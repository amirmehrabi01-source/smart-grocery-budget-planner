import { getProduct, type Allergen, type Product } from '../data/products';
import { DIFFICULTIES, type Household, type Restriction } from './household';
import type { Recipe } from '../data/recipes';

export const MIN_SERVINGS = 1;
export const MAX_SERVINGS = 24;

export function clampServings(n: number): number {
  if (!Number.isFinite(n)) return MIN_SERVINGS;
  return Math.min(MAX_SERVINGS, Math.max(MIN_SERVINGS, Math.trunc(n)));
}

const products = (r: Recipe): Product[] =>
  r.ingredients.map((i) => getProduct(i.productId)).filter((p): p is Product => p !== undefined);

/** Allergens present in the mock ingredient data. Derived, never hand-typed per recipe. */
export function recipeAllergens(r: Recipe): { contains: Allergen[]; mayContain: Allergen[] } {
  const contains = new Set<Allergen>();
  const may = new Set<Allergen>();
  for (const p of products(r)) {
    p.allergens.forEach((a) => contains.add(a));
    p.mayContain?.forEach((a) => may.add(a));
  }
  contains.forEach((a) => may.delete(a));
  return { contains: [...contains], mayContain: [...may] };
}

export interface DietFlags {
  vegan: boolean;
  vegetarian: boolean;
  pescatarian: boolean;
  glutenFree: boolean;
  dairyFree: boolean;
}

export function recipeDiet(r: Recipe): DietFlags {
  const ps = products(r);
  const meat = ps.some((p) => p.meat);
  const fish = ps.some((p) => p.allergens.includes('Fish'));
  const animal = ps.some((p) => p.allergens.includes('Milk') || p.allergens.includes('Eggs') || p.honey);
  return {
    vegan: !meat && !fish && !animal,
    vegetarian: !meat && !fish,
    pescatarian: !meat,
    glutenFree: !ps.some((p) => p.allergens.includes('Wheat')),
    dairyFree: !ps.some((p) => p.allergens.includes('Milk')),
  };
}

/** Most specific dietary labels to show on a card. */
export function dietTags(r: Recipe): string[] {
  const d = recipeDiet(r);
  const tags: string[] = [];
  if (d.vegan) tags.push('Vegan');
  else if (d.vegetarian) tags.push('Vegetarian');
  else if (d.pescatarian && products(r).some((p) => p.allergens.includes('Fish'))) tags.push('Pescatarian');
  if (d.glutenFree) tags.push('Gluten-free');
  if (d.dairyFree) tags.push('Dairy-free');
  return tags;
}

export function satisfiesRestriction(r: Recipe, restriction: Restriction): boolean {
  const d = recipeDiet(r);
  switch (restriction) {
    case 'Vegan': return d.vegan;
    case 'Vegetarian': return d.vegetarian;
    case 'Pescatarian': return d.pescatarian;
    case 'Gluten-free': return d.glutenFree;
    case 'Dairy-free': return d.dairyFree;
  }
}

export const totalMinutes = (r: Recipe) => r.prepMinutes + r.cookMinutes;

/** Words a like/dislike is matched against: recipe name, ingredient names and food groups. */
function searchableText(r: Recipe): string {
  return [r.name, ...products(r).map((p) => p.name), ...r.foodGroups].join(' ').toLowerCase();
}

/** Singular-ish match so "carrot" matches "Carrots" and "tomatoes" matches "Tomatoes". */
function termMatches(text: string, term: string): boolean {
  if (text.includes(term)) return true;
  const stem = term.replace(/(es|s)$/, '');
  return stem.length >= 3 && text.includes(stem);
}

export interface RecipeFilters {
  /** Allergies and restrictions are always applied; they cannot be switched off. */
  dislikes: boolean;
  appliances: boolean;
  difficulty: boolean;
  time: boolean;
  foodGroups: boolean;
  packedLunchOnly: boolean;
}

export const defaultFilters: RecipeFilters = {
  dislikes: true,
  appliances: true,
  difficulty: true,
  time: true,
  foodGroups: true,
  packedLunchOnly: false,
};

export interface RecipeEvaluation {
  matches: boolean;
  /** Human-readable reasons the recipe is hidden. Empty when it matches. */
  reasons: string[];
  /** Household likes that this recipe matches (used for ranking and badges). */
  likedTerms: string[];
}

export function evaluateRecipe(r: Recipe, household: Household, filters: RecipeFilters = defaultFilters): RecipeEvaluation {
  const reasons: string[] = [];
  const { members } = household;

  // FR-23: allergies and dietary restrictions (always on).
  const { contains, mayContain } = recipeAllergens(r);
  const flagged = new Set([...contains, ...mayContain]);
  const allergyHits = [...new Set(members.flatMap((m) => m.allergies))].filter((a) => flagged.has(a));
  if (allergyHits.length > 0) reasons.push(`Contains or may contain ${allergyHits.join(', ').toLowerCase()}`);

  const restrictionHits = [...new Set(members.flatMap((m) => m.restrictions))].filter((x) => !satisfiesRestriction(r, x));
  if (restrictionHits.length > 0) reasons.push(`Not ${restrictionHits.join(', ').toLowerCase()}`);

  const text = searchableText(r);
  if (filters.dislikes) {
    const hits = [...new Set(members.flatMap((m) => m.dislikes))].filter((d) => termMatches(text, d));
    if (hits.length > 0) reasons.push(`Includes a disliked food: ${hits.join(', ')}`);
  }

  // FR-24: preferences.
  if (filters.appliances && household.appliances.length > 0) {
    const missing = r.appliances.filter((a) => !household.appliances.includes(a));
    if (missing.length > 0) reasons.push(`Needs ${missing.join(', ').toLowerCase()}`);
  }
  if (filters.difficulty && household.maxDifficulty !== 'Any') {
    if (DIFFICULTIES.indexOf(r.difficulty) > DIFFICULTIES.indexOf(household.maxDifficulty)) {
      reasons.push(`${r.difficulty} is harder than ${household.maxDifficulty.toLowerCase()}`);
    }
  }
  if (filters.time && household.maxMinutes !== null && totalMinutes(r) > household.maxMinutes) {
    reasons.push(`Takes ${totalMinutes(r)} min (limit ${household.maxMinutes})`);
  }
  if (filters.foodGroups && household.foodGroups.length > 0) {
    const missing = household.foodGroups.filter((g) => !r.foodGroups.includes(g));
    if (missing.length > 0) reasons.push(`Missing food group: ${missing.join(', ').toLowerCase()}`);
  }
  if (filters.packedLunchOnly && !r.packedLunchFriendly) reasons.push('Not packed-lunch friendly');

  const likedTerms = [...new Set(members.flatMap((m) => m.likes))].filter((l) => termMatches(text, l));
  return { matches: reasons.length === 0, reasons, likedTerms };
}

/** Packs of a product needed for a set of recipes at given servings, summed before rounding up. */
export function packsNeeded(selection: { recipe: Recipe; servings: number }[]): Record<string, number> {
  const milli: Record<string, number> = {};
  for (const { recipe, servings } of selection) {
    for (const i of recipe.ingredients) {
      // Integer thousandths per serving-set, scaled by servings / baseServings without floats.
      milli[i.productId] = (milli[i.productId] ?? 0) + i.packMilli * servings * 1000 / recipe.baseServings;
    }
  }
  const out: Record<string, number> = {};
  for (const [id, m] of Object.entries(milli)) {
    // Round to the nearest whole milli first, then take the ceiling in whole packs.
    out[id] = Math.max(1, Math.ceil(Math.round(m) / 1_000_000));
  }
  return out;
}

/** Cost in cents of buying every pack a single recipe needs at the given servings. */
export function recipeCostCents(r: Recipe, servings: number): number {
  const packs = packsNeeded([{ recipe: r, servings }]);
  return Object.entries(packs).reduce((sum, [id, qty]) => sum + (getProduct(id)?.priceCents ?? 0) * qty, 0);
}

/** Scale an ingredient amount to the requested servings and format it for display. */
export function scaleAmount(amount: number, unit: string, servings: number, baseServings: number): string {
  const raw = (amount * servings) / baseServings;
  if (['count', 'slices', 'bars'].includes(unit)) return String(Math.max(1, Math.ceil(raw - 1e-9)));
  if (raw >= 50) return String(Math.round(raw / 5) * 5);
  if (raw >= 10) return String(Math.round(raw));
  const quarter = Math.round(raw * 4) / 4;
  const whole = Math.floor(quarter);
  const frac = quarter - whole;
  const glyph = frac === 0.25 ? '¼' : frac === 0.5 ? '½' : frac === 0.75 ? '¾' : '';
  if (quarter === 0) return '¼';
  return `${whole > 0 ? whole : ''}${glyph}` || '0';
}
