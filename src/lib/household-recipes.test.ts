import { PRODUCTS, getProduct } from '../data/products';
import { RECIPES, getRecipe } from '../data/recipes';
import { findCheaperAlternative } from './alternatives';
import { calculateTotalCents, getBudgetStatus } from './budget';
import {
  defaultHousehold,
  getHouseholdTotals,
  parseOptionalWholeNumber,
  parseWholeNumber,
  resizeMembers,
  sampleHousehold,
  sanitizeHousehold,
  type Household,
} from './household';
import { dietTags, evaluateRecipe, packsNeeded, recipeAllergens, recipeCostCents, scaleAmount } from './recipes';
import { initialState, reducer, type Action, type State } from '../state/reducer';

const recipe = (id: string) => {
  const r = getRecipe(id);
  if (!r) throw new Error(`missing recipe ${id}`);
  return r;
};

/** Household with one member, merged with overrides. */
function household(over: Partial<Household> = {}, member: Partial<Household['members'][number]> = {}): Household {
  return { ...defaultHousehold, members: [{ ...defaultHousehold.members[0], ...member }], ...over };
}

const visibleIds = (h: Household) => RECIPES.filter((r) => evaluateRecipe(r, h).matches).map((r) => r.id);

const run = (state: State, ...actions: Action[]) => actions.reduce(reducer, state);
const qty = (s: State, id: string) => s.items.find((i) => i.productId === id)?.quantity ?? 0;

describe('parseWholeNumber (FR-10/11/15/16 validation)', () => {
  it.each([['3', 3], [' 7 ', 7], ['0', 0]])('accepts %j', (raw, value) => {
    expect(parseWholeNumber(raw, 'X', 0, 10)).toEqual({ ok: true, value });
  });

  it.each(['', '  ', '-1', '-0', '2.5', 'abc', '1e2', '11', '+3', '٣'])('rejects %j', (raw) => {
    const r = parseWholeNumber(raw, 'X', 0, 10);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.length).toBeGreaterThan(0);
  });

  it('says "cannot be negative" for negatives', () => {
    const r = parseWholeNumber('-4', 'Meals per day', 1, 6);
    expect(r).toEqual({ ok: false, error: 'Meals per day cannot be negative.' });
  });

  it('optional numbers accept empty as null but still reject bad values', () => {
    expect(parseOptionalWholeNumber('', 'Time', 5, 480)).toEqual({ ok: true, value: null });
    expect(parseOptionalWholeNumber('45', 'Time', 5, 480)).toEqual({ ok: true, value: 45 });
    expect(parseOptionalWholeNumber('-5', 'Time', 5, 480).ok).toBe(false);
    expect(parseOptionalWholeNumber('2', 'Time', 5, 480).ok).toBe(false);
  });
});

describe('household model', () => {
  it('resizes members, keeping existing profiles and clamping to 1..12', () => {
    const three = resizeMembers(sampleHousehold.members, 3);
    expect(three).toHaveLength(3);
    expect(resizeMembers(three, 1)).toHaveLength(1);
    expect(resizeMembers(three, 1)[0]?.name).toBe('Alex (fictional)');
    expect(resizeMembers(three, 99)).toHaveLength(12);
    expect(resizeMembers(three, 0)).toHaveLength(1);
    expect(resizeMembers(three, 5)[2]).toEqual(three[2]);
  });

  it('totals weekly meals and packed lunches', () => {
    expect(getHouseholdTotals(sampleHousehold)).toEqual({ weeklyMeals: 3 * 3 * 7, packedLunches: 15 });
  });

  it('sanitizeHousehold drops invalid values instead of trusting them', () => {
    const h = sanitizeHousehold({
      members: [{ name: 'A'.repeat(99), age: -4, allergies: ['Peanuts', 'Bogus'], restrictions: 'nope', likes: ['  Fish  ', 'fish', ''], mealsPerDay: 99, packedLunchesPerWeek: -1 }],
      appliances: ['Oven', 'Toaster'],
      maxDifficulty: 'Impossible',
      maxMinutes: -3,
      foodGroups: ['Fruit', 'Candy'],
    });
    const m = h.members[0]!;
    expect(m.name).toHaveLength(30);
    expect(m.age).toBeNull();
    expect(m.allergies).toEqual(['Peanuts']);
    expect(m.restrictions).toEqual([]);
    expect(m.likes).toEqual(['fish']);
    expect(m.mealsPerDay).toBe(3);
    expect(m.packedLunchesPerWeek).toBe(0);
    expect(h.appliances).toEqual(['Oven']);
    expect(h.maxDifficulty).toBe('Any');
    expect(h.maxMinutes).toBeNull();
    expect(h.foodGroups).toEqual(['Fruit']);
  });

  it('sanitizeHousehold falls back to a one-member default for garbage', () => {
    expect(sanitizeHousehold(null).members).toHaveLength(1);
    expect(sanitizeHousehold({ members: [] }).members).toHaveLength(1);
    expect(sanitizeHousehold('x').members).toHaveLength(1);
  });
});

describe('recipe catalog (FR-21, FR-22)', () => {
  it('has a reasonable set of recipes with unique ids', () => {
    expect(RECIPES.length).toBeGreaterThanOrEqual(15);
    expect(new Set(RECIPES.map((r) => r.id)).size).toBe(RECIPES.length);
  });

  it('every recipe shows calories per serving and only uses catalog products', () => {
    for (const r of RECIPES) {
      expect(r.caloriesPerServing).toBeGreaterThan(0);
      expect(r.ingredients.length).toBeGreaterThan(0);
      for (const i of r.ingredients) expect(getProduct(i.productId), `${r.id}:${i.productId}`).toBeDefined();
    }
  });

  it('covers every difficulty and food group, and includes no-appliance recipes', () => {
    expect(new Set(RECIPES.map((r) => r.difficulty))).toEqual(new Set(['Easy', 'Intermediate', 'Advanced']));
    expect(new Set(RECIPES.flatMap((r) => r.foodGroups))).toEqual(new Set(['Vegetables', 'Fruit', 'Grains', 'Protein', 'Dairy']));
    expect(RECIPES.some((r) => r.appliances.length === 0)).toBe(true);
  });
});

describe('derived allergen and diet information (FR-23)', () => {
  it('derives allergens from ingredients, including "may contain"', () => {
    expect(recipeAllergens(recipe('spinach-scramble')).contains.sort()).toEqual(['Eggs', 'Milk', 'Wheat']);
    const parfait = recipeAllergens(recipe('yogurt-parfait'));
    expect(parfait.contains).toEqual(expect.arrayContaining(['Milk', 'Wheat', 'Tree nuts']));
    expect(parfait.mayContain).toEqual(['Peanuts']);
  });

  it('derives diet tags from ingredients', () => {
    expect(dietTags(recipe('citrus-fruit-bowl'))).toEqual(['Vegan', 'Gluten-free', 'Dairy-free']);
    expect(dietTags(recipe('veggie-egg-fried-rice'))).toEqual(['Vegetarian', 'Gluten-free', 'Dairy-free']);
    expect(dietTags(recipe('baked-salmon-rice'))).toEqual(['Pescatarian', 'Gluten-free', 'Dairy-free']);
    expect(dietTags(recipe('sheet-pan-chicken'))).toEqual(['Gluten-free', 'Dairy-free']);
    expect(dietTags(recipe('beef-tomato-penne'))).toEqual(['Dairy-free']);
  });
});

describe('recipe filtering (FR-23, FR-24)', () => {
  it('with an empty profile every recipe matches', () => {
    expect(visibleIds(defaultHousehold)).toHaveLength(RECIPES.length);
  });

  it('a peanut allergy hides recipes that contain or may contain peanuts', () => {
    const ids = visibleIds(household({}, { allergies: ['Peanuts'] }));
    expect(ids).not.toContain('yogurt-parfait'); // granola bars: may contain peanuts
    expect(ids).toContain('chicken-rice-bowl');
    expect(ids.length).toBe(RECIPES.length - 1);
  });

  it('a milk allergy hides every recipe with milk-based ingredients', () => {
    for (const id of visibleIds(household({}, { allergies: ['Milk'] }))) {
      expect(recipeAllergens(recipe(id)).contains).not.toContain('Milk');
    }
  });

  it('allergies from ANY member apply to the whole household', () => {
    const h: Household = {
      ...defaultHousehold,
      members: [
        { ...defaultHousehold.members[0]!, id: 'member-1' },
        { ...defaultHousehold.members[0]!, id: 'member-2', allergies: ['Fish'] },
      ],
    };
    expect(visibleIds(h)).not.toContain('baked-salmon-rice');
  });

  it('dietary restrictions: vegetarian, vegan, gluten-free, dairy-free', () => {
    const veg = visibleIds(household({}, { restrictions: ['Vegetarian'] }));
    expect(veg).toContain('veggie-egg-fried-rice');
    expect(veg).not.toContain('sheet-pan-chicken');
    expect(veg).not.toContain('baked-salmon-rice');

    expect(visibleIds(household({}, { restrictions: ['Vegan'] })).sort()).toEqual(['citrus-fruit-bowl', 'tomato-rice-skillet']);

    for (const id of visibleIds(household({}, { restrictions: ['Gluten-free'] }))) {
      expect(recipeAllergens(recipe(id)).contains).not.toContain('Wheat');
    }
    for (const id of visibleIds(household({}, { restrictions: ['Dairy-free'] }))) {
      expect(recipeAllergens(recipe(id)).contains).not.toContain('Milk');
    }
  });

  it('pescatarian allows fish but not meat', () => {
    const ids = visibleIds(household({}, { restrictions: ['Pescatarian'] }));
    expect(ids).toContain('baked-salmon-rice');
    expect(ids).not.toContain('sheet-pan-chicken');
  });

  it('maximum time limit hides longer recipes (inclusive boundary)', () => {
    const ids = visibleIds(household({ maxMinutes: 25 }));
    expect(ids).not.toContain('slow-cooker-beef-stew'); // 375 min
    expect(ids).toContain('veggie-egg-fried-rice'); // exactly 25 min
    expect(ids).not.toContain('tomato-rice-skillet'); // 35 min
    for (const id of ids) expect(recipe(id).prepMinutes + recipe(id).cookMinutes).toBeLessThanOrEqual(25);
  });

  it('complexity is an upper bound', () => {
    for (const id of visibleIds(household({ maxDifficulty: 'Easy' }))) expect(recipe(id).difficulty).toBe('Easy');
    const mid = visibleIds(household({ maxDifficulty: 'Intermediate' }));
    expect(mid).not.toContain('herb-beef-loaf');
    expect(mid).toContain('baked-salmon-rice');
    expect(visibleIds(household({ maxDifficulty: 'Advanced' }))).toHaveLength(RECIPES.length);
  });

  it('appliances: only recipes whose appliances are all available (no-cook always allowed)', () => {
    const ids = visibleIds(household({ appliances: ['Microwave'] }));
    expect(ids).toContain('tomato-cheddar-bagel-melts');
    expect(ids).toContain('yogurt-parfait'); // needs nothing
    expect(ids).not.toContain('sheet-pan-chicken');
    const both = visibleIds(household({ appliances: ['Oven', 'Stovetop'] }));
    expect(both).toContain('baked-salmon-rice');
    expect(both).not.toContain('slow-cooker-beef-stew');
    expect(visibleIds(household({ appliances: ['Air fryer'] }))).toContain('air-fryer-chicken-bites');
  });

  it('food groups: recipe must include every selected group', () => {
    const ids = visibleIds(household({ foodGroups: ['Fruit', 'Dairy'] }));
    expect(ids).toContain('yogurt-parfait');
    expect(ids).not.toContain('sheet-pan-chicken');
    for (const id of ids) expect(recipe(id).foodGroups).toEqual(expect.arrayContaining(['Fruit', 'Dairy']));
  });

  it('dislikes hide recipes by ingredient, recipe name or food group, tolerating plurals', () => {
    expect(visibleIds(household({}, { dislikes: ['spinach'] }))).not.toContain('spinach-scramble');
    expect(visibleIds(household({}, { dislikes: ['carrot'] }))).not.toContain('chicken-rice-bowl');
    expect(visibleIds(household({}, { dislikes: ['tomatoes'] }))).not.toContain('tomato-rice-skillet');
    expect(visibleIds(household({}, { dislikes: ['salmon'] }))).not.toContain('baked-salmon-rice');
  });

  it('likes are reported for ranking but never hide recipes', () => {
    const h = household({}, { likes: ['chicken'] });
    expect(visibleIds(h)).toHaveLength(RECIPES.length);
    expect(evaluateRecipe(recipe('sheet-pan-chicken'), h).likedTerms).toEqual(['chicken']);
    expect(evaluateRecipe(recipe('citrus-fruit-bowl'), h).likedTerms).toEqual([]);
  });

  it('combined QA scenario: allergy + time limit', () => {
    const h = household({ maxMinutes: 30 }, { allergies: ['Milk'] });
    const ids = visibleIds(h);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      expect(recipeAllergens(recipe(id)).contains).not.toContain('Milk');
      expect(recipe(id).prepMinutes + recipe(id).cookMinutes).toBeLessThanOrEqual(30);
    }
  });

  it('explains why a recipe is hidden', () => {
    const e = evaluateRecipe(recipe('yogurt-parfait'), household({}, { allergies: ['Peanuts'] }));
    expect(e.matches).toBe(false);
    expect(e.reasons[0]).toMatch(/peanuts/);
  });

  it('allergy and restriction filters cannot be switched off via the optional filters', () => {
    const h = household({}, { allergies: ['Peanuts'] });
    const off = { dislikes: false, appliances: false, difficulty: false, time: false, foodGroups: false, packedLunchOnly: false };
    expect(evaluateRecipe(recipe('yogurt-parfait'), h, off).matches).toBe(false);
  });
});

describe('servings scaling and packs (FR-26)', () => {
  it('scales ingredient amounts', () => {
    expect(scaleAmount(500, 'g', 4, 4)).toBe('500');
    expect(scaleAmount(500, 'g', 2, 4)).toBe('250');
    expect(scaleAmount(500, 'g', 6, 4)).toBe('750');
    expect(scaleAmount(2, 'tbsp', 2, 4)).toBe('1');
    expect(scaleAmount(1, 'tbsp', 2, 4)).toBe('½');
    expect(scaleAmount(1, 'tbsp', 1, 4)).toBe('¼');
    expect(scaleAmount(1, 'tbsp', 6, 4)).toBe('1½');
    expect(scaleAmount(8, 'count', 1, 4)).toBe('2');
    expect(scaleAmount(3, 'count', 1, 4)).toBe('1'); // count units round up to whole items
  });

  it('computes whole packs, rounding up', () => {
    const r = recipe('chicken-rice-bowl');
    expect(packsNeeded([{ recipe: r, servings: 4 }])).toEqual({ chicken: 1, rice: 1, carrots: 1, oil: 1 });
    expect(packsNeeded([{ recipe: r, servings: 8 }]).chicken).toBe(2); // 1.4 packs
    expect(packsNeeded([{ recipe: r, servings: 1 }]).chicken).toBe(1); // never zero
  });

  it('shares packs across recipes before rounding (olive oil is bought once)', () => {
    const packs = packsNeeded([
      { recipe: recipe('chicken-rice-bowl'), servings: 4 }, // oil 0.030
      { recipe: recipe('veggie-egg-fried-rice'), servings: 4 }, // oil 0.030
    ]);
    expect(packs.oil).toBe(1);
    expect(packs.rice).toBe(1); // 0.15 + 0.15 packs
  });

  it('costs a recipe in integer cents', () => {
    // chicken 12.99 + rice 10.99 + carrots 2.49 + oil 11.99
    expect(recipeCostCents(recipe('chicken-rice-bowl'), 4)).toBe(1299 + 1099 + 249 + 1199);
    expect(Number.isInteger(recipeCostCents(recipe('yogurt-parfait'), 7))).toBe(true);
  });
});

describe('recipe ingredients to shopping list (FR-25, FR-26)', () => {
  const withRecipe = (id: string, servings = 4) =>
    run(initialState, { type: 'SELECT_RECIPE', recipeId: id, servings }, { type: 'ADD_RECIPE_TO_LIST', recipeId: id });

  it('selecting alone does not touch the list', () => {
    const s = run(initialState, { type: 'SELECT_RECIPE', recipeId: 'yogurt-parfait', servings: 4 });
    expect(s.items).toEqual([]);
    expect(s.selectedRecipes).toEqual([{ recipeId: 'yogurt-parfait', servings: 4, inList: false }]);
  });

  it('adds every ingredient with the right pack counts and total', () => {
    const s = withRecipe('chicken-rice-bowl');
    expect(s.items).toEqual(
      expect.arrayContaining([
        { productId: 'chicken', quantity: 1 },
        { productId: 'rice', quantity: 1 },
        { productId: 'carrots', quantity: 1 },
        { productId: 'oil', quantity: 1 },
      ]),
    );
    expect(calculateTotalCents(s.items)).toBe(1299 + 1099 + 249 + 1199);
  });

  it('is idempotent: adding twice does not double-count', () => {
    const once = withRecipe('chicken-rice-bowl');
    const twice = run(once, { type: 'ADD_RECIPE_TO_LIST', recipeId: 'chicken-rice-bowl' });
    expect(twice.items).toEqual(once.items);
  });

  it('changing servings re-balances the list', () => {
    const s = run(withRecipe('chicken-rice-bowl'), { type: 'SET_RECIPE_SERVINGS', recipeId: 'chicken-rice-bowl', servings: 8 });
    expect(qty(s, 'chicken')).toBe(2);
    const back = run(s, { type: 'SET_RECIPE_SERVINGS', recipeId: 'chicken-rice-bowl', servings: 4 });
    expect(qty(back, 'chicken')).toBe(1);
  });

  it('servings are clamped to 1..24', () => {
    const s = run(withRecipe('chicken-rice-bowl'), { type: 'SET_RECIPE_SERVINGS', recipeId: 'chicken-rice-bowl', servings: 500 });
    expect(s.selectedRecipes[0]?.servings).toBe(24);
    const t = run(s, { type: 'SET_RECIPE_SERVINGS', recipeId: 'chicken-rice-bowl', servings: -2 });
    expect(t.selectedRecipes[0]?.servings).toBe(1);
  });

  it('keeps manually added items and adds recipe packs on top', () => {
    const s = run(
      initialState,
      { type: 'ADD_ITEM', productId: 'chicken' },
      { type: 'SELECT_RECIPE', recipeId: 'chicken-rice-bowl', servings: 4 },
      { type: 'ADD_RECIPE_TO_LIST', recipeId: 'chicken-rice-bowl' },
    );
    expect(qty(s, 'chicken')).toBe(2);
    const removed = run(s, { type: 'REMOVE_RECIPE_FROM_LIST', recipeId: 'chicken-rice-bowl' });
    expect(qty(removed, 'chicken')).toBe(1); // the manual one survives
    expect(qty(removed, 'rice')).toBe(0);
  });

  it('two recipes sharing ingredients combine packs without over-buying', () => {
    const s = run(
      withRecipe('chicken-rice-bowl'),
      { type: 'SELECT_RECIPE', recipeId: 'veggie-egg-fried-rice', servings: 4 },
      { type: 'ADD_RECIPE_TO_LIST', recipeId: 'veggie-egg-fried-rice' },
    );
    expect(qty(s, 'oil')).toBe(1);
    expect(qty(s, 'rice')).toBe(1);
    expect(qty(s, 'eggs')).toBe(1);
    const dropped = run(s, { type: 'DESELECT_RECIPE', recipeId: 'veggie-egg-fried-rice' });
    expect(qty(dropped, 'eggs')).toBe(0);
    expect(qty(dropped, 'chicken')).toBe(1);
  });

  it('deselecting a recipe removes only its ingredients', () => {
    const s = run(withRecipe('chicken-rice-bowl'), { type: 'DESELECT_RECIPE', recipeId: 'chicken-rice-bowl' });
    expect(s.items).toEqual([]);
    expect(s.selectedRecipes).toEqual([]);
  });

  it('does not re-add a product the user removed by hand', () => {
    const s = run(
      withRecipe('chicken-rice-bowl'),
      { type: 'REMOVE_ITEM', productId: 'oil' },
      { type: 'SET_RECIPE_SERVINGS', recipeId: 'chicken-rice-bowl', servings: 5 },
    );
    expect(qty(s, 'oil')).toBe(0);
  });

  it('cannot select the same recipe twice or an unknown recipe', () => {
    const s = run(initialState, { type: 'SELECT_RECIPE', recipeId: 'yogurt-parfait', servings: 2 }, { type: 'SELECT_RECIPE', recipeId: 'yogurt-parfait', servings: 9 }, { type: 'SELECT_RECIPE', recipeId: 'nope', servings: 2 });
    expect(s.selectedRecipes).toHaveLength(1);
    expect(s.selectedRecipes[0]?.servings).toBe(2);
  });

  it('clearing the list also clears recipe ingredient tracking', () => {
    const s = run(withRecipe('chicken-rice-bowl'), { type: 'CLEAR_LIST' });
    expect(s.items).toEqual([]);
    expect(s.selectedRecipes[0]?.inList).toBe(false);
    const again = run(s, { type: 'ADD_RECIPE_TO_LIST', recipeId: 'chicken-rice-bowl' });
    expect(qty(again, 'chicken')).toBe(1);
  });
});

describe('household reducer', () => {
  it('keeps three editable profiles', () => {
    let s = run(initialState, { type: 'SET_MEMBER_COUNT', count: 3 });
    s = run(
      s,
      { type: 'UPDATE_MEMBER', id: 'member-1', patch: { name: 'Pat', age: 40, restrictions: ['Vegetarian'] } },
      { type: 'UPDATE_MEMBER', id: 'member-2', patch: { age: 12, allergies: ['Peanuts', 'Milk'], likes: ['pasta'] } },
      { type: 'UPDATE_MEMBER', id: 'member-3', patch: { age: 3, dislikes: ['spinach'], mealsPerDay: 5 } },
    );
    expect(s.household.members.map((m) => m.age)).toEqual([40, 12, 3]);
    expect(s.household.members[1]?.allergies).toEqual(['Peanuts', 'Milk']);
    expect(s.household.members[2]?.mealsPerDay).toBe(5);
    // Editing one member leaves the others untouched.
    s = run(s, { type: 'UPDATE_MEMBER', id: 'member-1', patch: { age: 41 } });
    expect(s.household.members.map((m) => m.age)).toEqual([41, 12, 3]);
    expect(s.household.members[0]?.restrictions).toEqual(['Vegetarian']);
  });

  it('rejects invalid counts in the reducer too', () => {
    const base = run(initialState, { type: 'SET_MEMBER_COUNT', count: 2 });
    const bad = run(base, { type: 'UPDATE_MEMBER', id: 'member-1', patch: { age: -5, mealsPerDay: -1, packedLunchesPerWeek: -2 } });
    expect(bad.household.members[0]?.age).toBeNull();
    expect(bad.household.members[0]?.mealsPerDay).toBe(3);
    expect(bad.household.members[0]?.packedLunchesPerWeek).toBe(0);
    expect(run(base, { type: 'SET_MEMBER_COUNT', count: 2.5 }).household.members).toHaveLength(2);
  });

  it('stores valid preferences and ignores invalid ones', () => {
    let s = run(initialState, { type: 'UPDATE_HOUSEHOLD', patch: { appliances: ['Oven', 'Air fryer'], maxDifficulty: 'Easy', maxMinutes: 30, foodGroups: ['Protein'] } });
    expect(s.household).toMatchObject({ appliances: ['Oven', 'Air fryer'], maxDifficulty: 'Easy', maxMinutes: 30, foodGroups: ['Protein'] });
    s = run(s, { type: 'UPDATE_HOUSEHOLD', patch: { maxMinutes: -10 } });
    expect(s.household.maxMinutes).toBeNull();
  });

  it('loads the sample household and resets', () => {
    const s = run(initialState, { type: 'LOAD_SAMPLE_HOUSEHOLD' });
    expect(s.household.members).toHaveLength(3);
    expect(run(s, { type: 'RESET_HOUSEHOLD' }).household.members).toHaveLength(1);
  });
});

describe('budget alert thresholds with the requirements\' QA cases (FR-18 / FR-27)', () => {
  const budget = (cents: number) => ({ type: 'SET_BUDGET', cents }) as const;
  const status = (s: State) => getBudgetStatus(s.budgetCents, calculateTotalCents(s.items));

  it('$10 budget + two $5 products = exactly $10: "reached", $0 remaining', () => {
    const s = run(initialState, budget(1000), { type: 'ADD_ITEM', productId: 'granola' }, { type: 'ADD_ITEM', productId: 'granola' });
    expect(calculateTotalCents(s.items)).toBe(1000);
    expect(status(s)).toBe('reached');
  });

  it('add $1 more → over at $11; remove it → reached again at $10', () => {
    let s = run(initialState, budget(1000), { type: 'ADD_ITEM', productId: 'granola' }, { type: 'ADD_ITEM', productId: 'granola' });
    s = run(s, { type: 'ADD_ITEM', productId: 'bananas' });
    expect(calculateTotalCents(s.items)).toBe(1100);
    expect(status(s)).toBe('over');
    s = run(s, { type: 'REMOVE_ITEM', productId: 'bananas' });
    expect(calculateTotalCents(s.items)).toBe(1000);
    expect(status(s)).toBe('reached');
  });

  it('recipe ingredients count towards the same budget', () => {
    const s = run(initialState, budget(2000), { type: 'SELECT_RECIPE', recipeId: 'chicken-rice-bowl', servings: 4 }, { type: 'ADD_RECIPE_TO_LIST', recipeId: 'chicken-rice-bowl' });
    expect(calculateTotalCents(s.items)).toBe(3846);
    expect(status(s)).toBe('over');
  });
});

describe('lower-cost alternatives (FR-08)', () => {
  it('suggests the cheapest cheaper product in the same group, with savings × quantity', () => {
    const alt = findCheaperAlternative('chicken', 2, defaultHousehold);
    expect(alt?.product.id).toBe('beef');
    expect(alt?.savingsCents).toBe((1299 - 899) * 2);
  });

  it('suggests nothing when the product is already the cheapest or has no group', () => {
    expect(findCheaperAlternative('beef', 1, defaultHousehold)).toBeNull();
    expect(findCheaperAlternative('milk', 1, defaultHousehold)).toBeNull();
    expect(findCheaperAlternative('nope', 1, defaultHousehold)).toBeNull();
  });

  it('never suggests something that breaks a declared restriction', () => {
    const vegetarian = household({}, { restrictions: ['Vegetarian'] });
    expect(findCheaperAlternative('salmon', 1, vegetarian)).toBeNull(); // beef is meat
    const glutenFree = household({}, { restrictions: ['Gluten-free'] });
    expect(findCheaperAlternative('rice', 1, glutenFree)).toBeNull(); // pasta has wheat
    expect(findCheaperAlternative('rice', 1, defaultHousehold)?.product.id).toBe('pasta');
  });

  it('respects allergies, and every suggestion is strictly cheaper', () => {
    const wheat = household({}, { allergies: ['Wheat'] });
    expect(findCheaperAlternative('bagels', 1, wheat)).toBeNull();
    for (const p of PRODUCTS) {
      const alt = findCheaperAlternative(p.id, 1, defaultHousehold);
      if (alt) expect(alt.product.priceCents).toBeLessThan(p.priceCents);
    }
  });

  it('swapping moves the quantity and merges with an existing line', () => {
    let s = run(initialState, { type: 'ADD_ITEM', productId: 'chicken' }, { type: 'SET_QUANTITY', productId: 'chicken', quantity: 3 });
    s = run(s, { type: 'SWAP_ITEM', fromId: 'chicken', toId: 'beef' });
    expect(qty(s, 'chicken')).toBe(0);
    expect(qty(s, 'beef')).toBe(3);
    s = run(s, { type: 'ADD_ITEM', productId: 'salmon' }, { type: 'SWAP_ITEM', fromId: 'salmon', toId: 'beef' });
    expect(qty(s, 'beef')).toBe(4);
    expect(s.items).toHaveLength(1);
  });
});
