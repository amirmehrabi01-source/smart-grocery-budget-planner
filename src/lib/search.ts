import type { Product } from '../data/products';

/**
 * Header product search. Case-insensitive; every word typed must appear somewhere in the
 * product's name, category or pack size. An empty query matches everything.
 */
export function matchesQuery(product: Pick<Product, 'name' | 'category' | 'unit'>, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = `${product.name} ${product.category} ${product.unit}`.toLowerCase();
  return words.every((w) => haystack.includes(w));
}
