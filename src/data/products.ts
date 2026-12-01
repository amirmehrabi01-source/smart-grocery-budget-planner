export const CATEGORIES = [
  'Produce',
  'Dairy & Eggs',
  'Meat & Seafood',
  'Bakery',
  'Pantry',
  'Snacks & Drinks',
] as const;

export type Category = (typeof CATEGORIES)[number];

/** Allergens a household member can declare. Mock ingredient data only: never a safety guarantee. */
export const ALLERGENS = ['Peanuts', 'Tree nuts', 'Milk', 'Eggs', 'Fish', 'Shellfish', 'Wheat', 'Soy', 'Sesame'] as const;
export type Allergen = (typeof ALLERGENS)[number];

export interface Product {
  id: string;
  name: string;
  /** Price in integer cents (CAD). */
  priceCents: number;
  category: Category;
  /** Pack size / unit label shown on the card. */
  unit: string;
  emoji: string;
  /** Mock ingredient data used for recipe filtering (FR-23). */
  allergens: Allergen[];
  /** Mock "may contain" cross-contact warnings; treated like allergens when filtering. */
  mayContain?: Allergen[];
  meat?: boolean;
  honey?: boolean;
  /** Products in the same group are considered interchangeable for lower-cost suggestions (FR-08). */
  group?: string;
}

/**
 * Fictional catalog. Prices are mock CAD values, not real store prices.
 * Granola bars ($5.00) and bananas ($1.00) are round on purpose so the QA cases in the requirements
 * ("$5 product", "$10 of groceries", "add $1 more") can be executed literally.
 */
export const PRODUCTS: Product[] = [
  { id: 'apples', name: 'Orchard Gala Apples', priceCents: 599, category: 'Produce', unit: '1.36 kg bag', emoji: '🍎', allergens: [], group: 'fruit' },
  { id: 'bananas', name: 'Sunny Bananas', priceCents: 100, category: 'Produce', unit: 'per bunch', emoji: '🍌', allergens: [], group: 'fruit' },
  { id: 'spinach', name: 'Baby Spinach', priceCents: 449, category: 'Produce', unit: '312 g tub', emoji: '🥬', allergens: [], group: 'veg' },
  { id: 'carrots', name: 'Prairie Carrots', priceCents: 249, category: 'Produce', unit: '1.36 kg bag', emoji: '🥕', allergens: [], group: 'veg' },

  { id: 'milk', name: 'Maple Valley 2% Milk', priceCents: 549, category: 'Dairy & Eggs', unit: '2 L', emoji: '🥛', allergens: ['Milk'] },
  { id: 'eggs', name: 'Free-Run Large Eggs', priceCents: 499, category: 'Dairy & Eggs', unit: '12 count', emoji: '🥚', allergens: ['Eggs'] },
  { id: 'cheddar', name: 'Old Cheddar Cheese', priceCents: 699, category: 'Dairy & Eggs', unit: '400 g block', emoji: '🧀', allergens: ['Milk'] },
  { id: 'yogurt', name: 'Plain Greek Yogurt', priceCents: 579, category: 'Dairy & Eggs', unit: '750 g tub', emoji: '🥣', allergens: ['Milk'] },

  { id: 'chicken', name: 'Chicken Breast', priceCents: 1299, category: 'Meat & Seafood', unit: 'per pack (~700 g)', emoji: '🍗', allergens: [], meat: true, group: 'protein' },
  { id: 'beef', name: 'Lean Ground Beef', priceCents: 899, category: 'Meat & Seafood', unit: '450 g', emoji: '🥩', allergens: [], meat: true, group: 'protein' },
  { id: 'salmon', name: 'Atlantic Salmon Fillets', priceCents: 1499, category: 'Meat & Seafood', unit: '340 g', emoji: '🐟', allergens: ['Fish'], group: 'protein' },

  { id: 'bread', name: 'Whole Wheat Bread', priceCents: 349, category: 'Bakery', unit: '675 g loaf', emoji: '🍞', allergens: ['Wheat'], group: 'bread' },
  { id: 'bagels', name: 'Plain Bagels', priceCents: 399, category: 'Bakery', unit: '6 count', emoji: '🥯', allergens: ['Wheat'], mayContain: ['Sesame'], group: 'bread' },

  { id: 'pasta', name: 'Penne Rigate Pasta', priceCents: 229, category: 'Pantry', unit: '500 g', emoji: '🍝', allergens: ['Wheat'], group: 'starch' },
  { id: 'rice', name: 'Jasmine Rice', priceCents: 1099, category: 'Pantry', unit: '2 kg bag', emoji: '🍚', allergens: [], group: 'starch' },
  { id: 'tomatoes', name: 'Diced Tomatoes', priceCents: 189, category: 'Pantry', unit: '796 mL can', emoji: '🥫', allergens: [] },
  { id: 'oil', name: 'Extra Virgin Olive Oil', priceCents: 1199, category: 'Pantry', unit: '1 L', emoji: '🫒', allergens: [] },

  { id: 'granola', name: 'Honey Oat Granola Bars', priceCents: 500, category: 'Snacks & Drinks', unit: '8 count', emoji: '🍫', allergens: ['Wheat', 'Tree nuts'], mayContain: ['Peanuts'], honey: true },
  { id: 'juice', name: 'Pure Orange Juice', priceCents: 449, category: 'Snacks & Drinks', unit: '1.75 L', emoji: '🍊', allergens: [] },
  { id: 'coffee', name: 'Medium Roast Coffee', priceCents: 1399, category: 'Snacks & Drinks', unit: '340 g', emoji: '☕', allergens: [] },
];

export function getProduct(id: string): Product | undefined {
  return PRODUCTS.find((p) => p.id === id);
}
