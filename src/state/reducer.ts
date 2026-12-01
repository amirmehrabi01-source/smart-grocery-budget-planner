import type { ListItem } from '../lib/budget';
import { clampQuantity, MAX_BUDGET_CENTS } from '../lib/validation';
import { getProduct } from '../data/products';
import { getRecipe } from '../data/recipes';
import {
  defaultHousehold,
  resizeMembers,
  sampleHousehold,
  sanitizeHousehold,
  type Household,
  type Member,
} from '../lib/household';
import { clampServings, packsNeeded } from '../lib/recipes';

export interface SelectedRecipe {
  recipeId: string;
  servings: number;
  /** True when this recipe's ingredients are currently included in the shopping list. */
  inList: boolean;
}

export interface State {
  /** Weekly budget in integer cents, or null until the user sets one. */
  budgetCents: number | null;
  items: ListItem[];
  household: Household;
  selectedRecipes: SelectedRecipe[];
  /** Packs per product currently contributed to the list by recipes. Lets us add/remove them idempotently. */
  recipeQty: Record<string, number>;
}

export type MemberPatch = Partial<Omit<Member, 'id'>>;

export type Action =
  | { type: 'SET_BUDGET'; cents: number }
  | { type: 'ADD_ITEM'; productId: string }
  | { type: 'REMOVE_ITEM'; productId: string }
  | { type: 'SET_QUANTITY'; productId: string; quantity: number }
  | { type: 'SWAP_ITEM'; fromId: string; toId: string }
  | { type: 'CLEAR_LIST' }
  | { type: 'SET_MEMBER_COUNT'; count: number }
  | { type: 'UPDATE_MEMBER'; id: string; patch: MemberPatch }
  | { type: 'UPDATE_HOUSEHOLD'; patch: Partial<Omit<Household, 'members'>> }
  | { type: 'LOAD_SAMPLE_HOUSEHOLD' }
  | { type: 'RESET_HOUSEHOLD' }
  | { type: 'SELECT_RECIPE'; recipeId: string; servings: number }
  | { type: 'DESELECT_RECIPE'; recipeId: string }
  | { type: 'SET_RECIPE_SERVINGS'; recipeId: string; servings: number }
  | { type: 'ADD_RECIPE_TO_LIST'; recipeId: string }
  | { type: 'REMOVE_RECIPE_FROM_LIST'; recipeId: string };

export const initialState: State = {
  budgetCents: null,
  items: [],
  household: defaultHousehold,
  selectedRecipes: [],
  recipeQty: {},
};

/**
 * Re-balance the shopping list so it contains exactly the packs the "in list" recipes need.
 * The list is changed only by the difference from what recipes previously contributed, so
 * calling this repeatedly (or after changing servings) never double-counts, and manual items survive.
 */
function syncRecipes(state: State, selectedRecipes: SelectedRecipe[]): State {
  const selection = selectedRecipes
    .filter((s) => s.inList)
    .flatMap((s) => {
      const recipe = getRecipe(s.recipeId);
      return recipe ? [{ recipe, servings: s.servings }] : [];
    });
  const need = packsNeeded(selection);

  let items = state.items;
  const ids = new Set([...Object.keys(need), ...Object.keys(state.recipeQty)]);
  for (const id of ids) {
    const delta = (need[id] ?? 0) - (state.recipeQty[id] ?? 0);
    if (delta === 0 || !getProduct(id)) continue;
    const existing = items.find((i) => i.productId === id);
    if (existing) {
      const next = existing.quantity + delta;
      items =
        next <= 0
          ? items.filter((i) => i.productId !== id)
          : items.map((i) => (i.productId === id ? { ...i, quantity: clampQuantity(next) } : i));
    } else if (delta > 0) {
      items = [...items, { productId: id, quantity: clampQuantity(delta) }];
    }
  }
  return { ...state, items, selectedRecipes, recipeQty: need };
}

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'SET_BUDGET':
      if (!Number.isInteger(action.cents) || action.cents <= 0 || action.cents > MAX_BUDGET_CENTS) {
        return state;
      }
      return { ...state, budgetCents: action.cents };

    case 'ADD_ITEM': {
      if (!getProduct(action.productId)) return state;
      const existing = state.items.find((i) => i.productId === action.productId);
      if (existing) {
        return {
          ...state,
          items: state.items.map((i) =>
            i.productId === action.productId ? { ...i, quantity: clampQuantity(i.quantity + 1) } : i,
          ),
        };
      }
      return { ...state, items: [...state.items, { productId: action.productId, quantity: 1 }] };
    }

    case 'REMOVE_ITEM':
      // recipeQty is deliberately kept: a manual removal must not be silently undone by a later sync.
      return { ...state, items: state.items.filter((i) => i.productId !== action.productId) };

    case 'SET_QUANTITY':
      return {
        ...state,
        items: state.items.map((i) =>
          i.productId === action.productId ? { ...i, quantity: clampQuantity(action.quantity) } : i,
        ),
      };

    case 'SWAP_ITEM': {
      const from = state.items.find((i) => i.productId === action.fromId);
      if (!from || !getProduct(action.toId) || action.fromId === action.toId) return state;
      const without = state.items.filter((i) => i.productId !== action.fromId);
      const target = without.find((i) => i.productId === action.toId);
      const items = target
        ? without.map((i) => (i.productId === action.toId ? { ...i, quantity: clampQuantity(i.quantity + from.quantity) } : i))
        : state.items.map((i) => (i.productId === action.fromId ? { productId: action.toId, quantity: i.quantity } : i));
      return { ...state, items };
    }

    case 'CLEAR_LIST':
      return {
        ...state,
        items: [],
        recipeQty: {},
        selectedRecipes: state.selectedRecipes.map((s) => ({ ...s, inList: false })),
      };

    case 'SET_MEMBER_COUNT':
      if (!Number.isInteger(action.count)) return state;
      return { ...state, household: { ...state.household, members: resizeMembers(state.household.members, action.count) } };

    case 'UPDATE_MEMBER': {
      const members = state.household.members.map((m) => (m.id === action.id ? { ...m, ...action.patch } : m));
      // Re-run sanitisation so any out-of-range value is dropped here rather than trusted from the UI.
      return { ...state, household: sanitizeHousehold({ ...state.household, members }) };
    }

    case 'UPDATE_HOUSEHOLD':
      return { ...state, household: sanitizeHousehold({ ...state.household, ...action.patch }) };

    case 'LOAD_SAMPLE_HOUSEHOLD':
      return { ...state, household: sampleHousehold };

    case 'RESET_HOUSEHOLD':
      return { ...state, household: defaultHousehold };

    case 'SELECT_RECIPE': {
      if (!getRecipe(action.recipeId) || state.selectedRecipes.some((s) => s.recipeId === action.recipeId)) return state;
      const next = [...state.selectedRecipes, { recipeId: action.recipeId, servings: clampServings(action.servings), inList: false }];
      return { ...state, selectedRecipes: next };
    }

    case 'DESELECT_RECIPE':
      return syncRecipes(state, state.selectedRecipes.filter((s) => s.recipeId !== action.recipeId));

    case 'SET_RECIPE_SERVINGS':
      return syncRecipes(
        state,
        state.selectedRecipes.map((s) => (s.recipeId === action.recipeId ? { ...s, servings: clampServings(action.servings) } : s)),
      );

    case 'ADD_RECIPE_TO_LIST':
      return syncRecipes(
        state,
        state.selectedRecipes.map((s) => (s.recipeId === action.recipeId ? { ...s, inList: true } : s)),
      );

    case 'REMOVE_RECIPE_FROM_LIST':
      return syncRecipes(
        state,
        state.selectedRecipes.map((s) => (s.recipeId === action.recipeId ? { ...s, inList: false } : s)),
      );
  }
}
