import { PRODUCTS, getProduct, type Product } from '../data/products';
import type { Household } from './household';
import { satisfiesRestrictionForProduct } from './productDiet';

export interface Alternative {
  product: Product;
  /** Savings in cents for the given quantity. Always positive. */
  savingsCents: number;
}

/** True when the product is OK for every declared allergy and restriction in the household. */
export function productFitsHousehold(p: Product, household: Household): boolean {
  const allergies = new Set(household.members.flatMap((m) => m.allergies));
  const flagged = [...p.allergens, ...(p.mayContain ?? [])];
  if (flagged.some((a) => allergies.has(a))) return false;
  const restrictions = new Set(household.members.flatMap((m) => m.restrictions));
  return [...restrictions].every((r) => satisfiesRestrictionForProduct(p, r));
}

/**
 * FR-08: the cheapest cheaper product in the same interchangeable group (e.g. protein, bread),
 * excluding anything that conflicts with the household's declared allergies and restrictions.
 */
export function findCheaperAlternative(productId: string, quantity: number, household: Household): Alternative | null {
  const current = getProduct(productId);
  if (!current?.group) return null;
  const candidates = PRODUCTS.filter(
    (p) => p.id !== current.id && p.group === current.group && p.priceCents < current.priceCents && productFitsHousehold(p, household),
  ).sort((a, b) => a.priceCents - b.priceCents);
  const best = candidates[0];
  return best ? { product: best, savingsCents: (current.priceCents - best.priceCents) * quantity } : null;
}
