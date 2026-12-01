import { createContext, useContext, useEffect, useReducer, type Dispatch, type ReactNode } from 'react';
import { getProduct } from '../data/products';
import { getRecipe } from '../data/recipes';
import { sanitizeHousehold } from '../lib/household';
import { clampServings } from '../lib/recipes';
import { clampQuantity, MAX_BUDGET_CENTS } from '../lib/validation';
import { initialState, reducer, type Action, type SelectedRecipe, type State } from './reducer';

// Saves holding only a budget and items still load; any missing field falls back to its default.
const STORAGE_KEY = 'sgbp.v1';

/** Read saved state defensively: anything malformed falls back to the initial state. */
export function loadState(): State {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialState;
    const data = JSON.parse(raw) as Partial<State>;

    const budget = data.budgetCents;
    const budgetCents =
      typeof budget === 'number' && Number.isInteger(budget) && budget > 0 && budget <= MAX_BUDGET_CENTS
        ? budget
        : null;

    const items = Array.isArray(data.items)
      ? data.items
          .filter((i) => i && typeof i.productId === 'string' && getProduct(i.productId))
          .map((i) => ({ productId: i.productId, quantity: clampQuantity(Number(i.quantity)) }))
      : [];

    const selectedRecipes: SelectedRecipe[] = Array.isArray(data.selectedRecipes)
      ? data.selectedRecipes
          .filter((s) => s && typeof s.recipeId === 'string' && getRecipe(s.recipeId))
          .map((s) => ({ recipeId: s.recipeId, servings: clampServings(Number(s.servings)), inList: s.inList === true }))
      : [];

    const recipeQty: Record<string, number> = {};
    if (data.recipeQty && typeof data.recipeQty === 'object') {
      for (const [id, qty] of Object.entries(data.recipeQty)) {
        if (getProduct(id) && typeof qty === 'number' && Number.isInteger(qty) && qty > 0) recipeQty[id] = qty;
      }
    }

    return { budgetCents, items, household: sanitizeHousehold(data.household), selectedRecipes, recipeQty };
  } catch {
    return initialState;
  }
}

const StateContext = createContext<State>(initialState);
const DispatchContext = createContext<Dispatch<Action>>(() => undefined);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage may be unavailable (private mode / quota); the app still works in memory.
    }
  }, [state]);

  return (
    <StateContext.Provider value={state}>
      <DispatchContext.Provider value={dispatch}>{children}</DispatchContext.Provider>
    </StateContext.Provider>
  );
}

export const useAppState = () => useContext(StateContext);
export const useAppDispatch = () => useContext(DispatchContext);
