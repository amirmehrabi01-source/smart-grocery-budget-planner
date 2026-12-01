import type { Product } from '../data/products';
import type { Restriction } from './household';

/** Product-level dietary check, used to keep lower-cost suggestions consistent with the household profile. */
export function satisfiesRestrictionForProduct(p: Product, restriction: Restriction): boolean {
  const fish = p.allergens.includes('Fish');
  const dairy = p.allergens.includes('Milk');
  const egg = p.allergens.includes('Eggs');
  switch (restriction) {
    case 'Vegan': return !p.meat && !fish && !dairy && !egg && !p.honey;
    case 'Vegetarian': return !p.meat && !fish;
    case 'Pescatarian': return !p.meat;
    case 'Gluten-free': return !p.allergens.includes('Wheat');
    case 'Dairy-free': return !dairy;
  }
}
