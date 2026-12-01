import type { Appliance, Difficulty, FoodGroup } from '../lib/household';

export interface RecipeIngredient {
  productId: string;
  /** Amount for `baseServings`, shown to the user and scaled with servings. */
  amount: number;
  unit: string;
  /**
   * Fraction of one catalog pack consumed at `baseServings`, in thousandths (500 = half a pack).
   * Integer thousandths keep the pack maths free of floating-point error.
   */
  packMilli: number;
}

export interface Recipe {
  id: string;
  name: string;
  emoji: string;
  description: string;
  difficulty: Difficulty;
  prepMinutes: number;
  cookMinutes: number;
  /** Mock estimate. Not medical or nutritional advice. */
  caloriesPerServing: number;
  baseServings: number;
  /** All of these are required to make the recipe. Empty = no cooking appliance needed. */
  appliances: Appliance[];
  foodGroups: FoodGroup[];
  /** Travels well for school or takeaway lunches. */
  packedLunchFriendly: boolean;
  ingredients: RecipeIngredient[];
}

const ing = (productId: string, amount: number, unit: string, packMilli: number): RecipeIngredient => ({
  productId,
  amount,
  unit,
  packMilli,
});

/** Fictional recipes built only from catalog products so every ingredient can go on the shopping list. */
export const RECIPES: Recipe[] = [
  {
    id: 'spinach-scramble',
    name: 'Spinach & Cheddar Scramble on Toast',
    emoji: '🍳',
    description: 'Soft scrambled eggs with wilted spinach and melted cheddar.',
    difficulty: 'Easy', prepMinutes: 5, cookMinutes: 10, caloriesPerServing: 390, baseServings: 4,
    appliances: ['Stovetop'], foodGroups: ['Protein', 'Grains', 'Vegetables', 'Dairy'], packedLunchFriendly: false,
    ingredients: [ing('eggs', 8, 'count', 667), ing('spinach', 100, 'g', 320), ing('cheddar', 80, 'g', 200), ing('bread', 8, 'slices', 500)],
  },
  {
    id: 'chicken-rice-bowl',
    name: 'Chicken & Veggie Rice Bowls',
    emoji: '🍚',
    description: 'Pan-seared chicken over jasmine rice with glazed carrots.',
    difficulty: 'Easy', prepMinutes: 10, cookMinutes: 20, caloriesPerServing: 520, baseServings: 4,
    appliances: ['Stovetop'], foodGroups: ['Protein', 'Grains', 'Vegetables'], packedLunchFriendly: true,
    ingredients: [ing('chicken', 500, 'g', 700), ing('rice', 300, 'g', 150), ing('carrots', 300, 'g', 220), ing('oil', 2, 'tbsp', 30)],
  },
  {
    id: 'beef-tomato-penne',
    name: 'Beef & Tomato Penne',
    emoji: '🍝',
    description: 'Hearty weeknight pasta with a simple beef and tomato sauce.',
    difficulty: 'Easy', prepMinutes: 10, cookMinutes: 25, caloriesPerServing: 610, baseServings: 4,
    appliances: ['Stovetop'], foodGroups: ['Protein', 'Grains', 'Vegetables'], packedLunchFriendly: true,
    ingredients: [ing('beef', 450, 'g', 1000), ing('pasta', 400, 'g', 800), ing('tomatoes', 796, 'mL', 1000), ing('oil', 1, 'tbsp', 15)],
  },
  {
    id: 'baked-salmon-rice',
    name: 'Baked Salmon with Spinach Rice',
    emoji: '🐟',
    description: 'Oven-baked salmon fillets served on garlicky spinach rice.',
    difficulty: 'Intermediate', prepMinutes: 15, cookMinutes: 25, caloriesPerServing: 540, baseServings: 4,
    appliances: ['Oven', 'Stovetop'], foodGroups: ['Protein', 'Grains', 'Vegetables'], packedLunchFriendly: false,
    ingredients: [ing('salmon', 340, 'g', 1000), ing('rice', 300, 'g', 150), ing('spinach', 150, 'g', 480), ing('oil', 1, 'tbsp', 15)],
  },
  {
    id: 'cheesy-baked-penne',
    name: 'Cheesy Baked Penne',
    emoji: '🧀',
    description: 'Penne baked in tomato sauce with spinach and a cheddar crust.',
    difficulty: 'Intermediate', prepMinutes: 20, cookMinutes: 30, caloriesPerServing: 560, baseServings: 4,
    appliances: ['Oven', 'Stovetop'], foodGroups: ['Grains', 'Dairy', 'Vegetables'], packedLunchFriendly: true,
    ingredients: [ing('pasta', 400, 'g', 800), ing('tomatoes', 796, 'mL', 1000), ing('cheddar', 150, 'g', 375), ing('spinach', 100, 'g', 320)],
  },
  {
    id: 'yogurt-parfait',
    name: 'Yogurt, Banana & Granola Parfait',
    emoji: '🥣',
    description: 'Layered Greek yogurt, sliced banana and crumbled granola bars. No cooking.',
    difficulty: 'Easy', prepMinutes: 5, cookMinutes: 0, caloriesPerServing: 320, baseServings: 4,
    appliances: [], foodGroups: ['Dairy', 'Fruit', 'Grains'], packedLunchFriendly: true,
    ingredients: [ing('yogurt', 500, 'g', 667), ing('bananas', 4, 'count', 800), ing('granola', 4, 'bars', 500)],
  },
  {
    id: 'sheet-pan-chicken',
    name: 'Sheet-Pan Chicken & Carrots',
    emoji: '🥕',
    description: 'Roasted chicken breast and carrots on one tray. Minimal cleanup.',
    difficulty: 'Easy', prepMinutes: 10, cookMinutes: 35, caloriesPerServing: 430, baseServings: 4,
    appliances: ['Oven'], foodGroups: ['Protein', 'Vegetables'], packedLunchFriendly: false,
    ingredients: [ing('chicken', 700, 'g', 1000), ing('carrots', 600, 'g', 440), ing('oil', 2, 'tbsp', 30)],
  },
  {
    id: 'slow-cooker-beef-stew',
    name: 'Slow-Cooker Beef & Carrot Stew',
    emoji: '🍲',
    description: 'Set it and forget it: tender beef, carrots and tomato over rice.',
    difficulty: 'Easy', prepMinutes: 15, cookMinutes: 360, caloriesPerServing: 480, baseServings: 4,
    appliances: ['Slow cooker'], foodGroups: ['Protein', 'Vegetables', 'Grains'], packedLunchFriendly: false,
    ingredients: [ing('beef', 900, 'g', 2000), ing('carrots', 500, 'g', 370), ing('tomatoes', 796, 'mL', 1000), ing('rice', 200, 'g', 100)],
  },
  {
    id: 'air-fryer-chicken-bites',
    name: 'Air-Fryer Chicken Bites & Apple Slices',
    emoji: '🍗',
    description: 'Crispy breaded chicken bites with crunchy apple on the side.',
    difficulty: 'Intermediate', prepMinutes: 15, cookMinutes: 15, caloriesPerServing: 410, baseServings: 4,
    appliances: ['Air fryer'], foodGroups: ['Protein', 'Fruit', 'Grains'], packedLunchFriendly: true,
    ingredients: [ing('chicken', 700, 'g', 1000), ing('apples', 4, 'count', 500), ing('bread', 4, 'slices', 250), ing('eggs', 2, 'count', 167)],
  },
  {
    id: 'tomato-cheddar-bagel-melts',
    name: 'Tomato & Cheddar Bagel Melts',
    emoji: '🥯',
    description: 'Toasted bagel halves with tomato and melted cheddar.',
    difficulty: 'Easy', prepMinutes: 5, cookMinutes: 5, caloriesPerServing: 450, baseServings: 4,
    appliances: ['Microwave'], foodGroups: ['Grains', 'Dairy', 'Vegetables'], packedLunchFriendly: true,
    ingredients: [ing('bagels', 4, 'count', 667), ing('cheddar', 120, 'g', 300), ing('tomatoes', 200, 'mL', 250)],
  },
  {
    id: 'banana-yogurt-smoothie',
    name: 'Banana Yogurt Smoothie',
    emoji: '🥤',
    description: 'A thick, creamy breakfast smoothie.',
    difficulty: 'Easy', prepMinutes: 5, cookMinutes: 0, caloriesPerServing: 230, baseServings: 4,
    appliances: ['Blender'], foodGroups: ['Fruit', 'Dairy'], packedLunchFriendly: false,
    ingredients: [ing('bananas', 4, 'count', 800), ing('yogurt', 375, 'g', 500), ing('milk', 500, 'mL', 250)],
  },
  {
    id: 'veggie-egg-fried-rice',
    name: 'Veggie Egg Fried Rice',
    emoji: '🍳',
    description: 'Quick fried rice with egg, carrot and spinach.',
    difficulty: 'Easy', prepMinutes: 10, cookMinutes: 15, caloriesPerServing: 440, baseServings: 4,
    appliances: ['Stovetop'], foodGroups: ['Protein', 'Grains', 'Vegetables'], packedLunchFriendly: true,
    ingredients: [ing('eggs', 4, 'count', 333), ing('rice', 300, 'g', 150), ing('carrots', 200, 'g', 150), ing('spinach', 100, 'g', 320), ing('oil', 2, 'tbsp', 30)],
  },
  {
    id: 'tomato-rice-skillet',
    name: 'Smoky Tomato Rice Skillet',
    emoji: '🍅',
    description: 'One-pan rice simmered in tomato with spinach and carrot.',
    difficulty: 'Easy', prepMinutes: 10, cookMinutes: 25, caloriesPerServing: 380, baseServings: 4,
    appliances: ['Stovetop'], foodGroups: ['Grains', 'Vegetables'], packedLunchFriendly: true,
    ingredients: [ing('rice', 300, 'g', 150), ing('tomatoes', 796, 'mL', 1000), ing('spinach', 150, 'g', 480), ing('carrots', 200, 'g', 150), ing('oil', 2, 'tbsp', 30)],
  },
  {
    id: 'seared-salmon-carrots',
    name: 'Pan-Seared Salmon with Roasted Carrots',
    emoji: '🐟',
    description: 'Crisp-skinned salmon with oven-roasted carrots. Needs timing and attention.',
    difficulty: 'Advanced', prepMinutes: 15, cookMinutes: 25, caloriesPerServing: 470, baseServings: 4,
    appliances: ['Stovetop', 'Oven'], foodGroups: ['Protein', 'Vegetables'], packedLunchFriendly: false,
    ingredients: [ing('salmon', 680, 'g', 2000), ing('carrots', 500, 'g', 370), ing('oil', 2, 'tbsp', 30)],
  },
  {
    id: 'slow-cooker-tomato-chicken',
    name: 'Slow-Cooker Tomato Chicken',
    emoji: '🍲',
    description: 'Chicken simmered all day with tomato and carrots, served over rice.',
    difficulty: 'Intermediate', prepMinutes: 15, cookMinutes: 300, caloriesPerServing: 450, baseServings: 4,
    appliances: ['Slow cooker'], foodGroups: ['Protein', 'Vegetables', 'Grains'], packedLunchFriendly: false,
    ingredients: [ing('chicken', 700, 'g', 1000), ing('tomatoes', 796, 'mL', 1000), ing('carrots', 400, 'g', 300), ing('rice', 200, 'g', 100)],
  },
  {
    id: 'apple-cheddar-plate',
    name: 'Apple, Cheddar & Toast Lunch Plate',
    emoji: '🍎',
    description: 'A no-cook snack plate that packs well for school or work.',
    difficulty: 'Easy', prepMinutes: 10, cookMinutes: 0, caloriesPerServing: 360, baseServings: 4,
    appliances: [], foodGroups: ['Fruit', 'Dairy', 'Grains'], packedLunchFriendly: true,
    ingredients: [ing('apples', 4, 'count', 500), ing('cheddar', 160, 'g', 400), ing('bread', 4, 'slices', 250)],
  },
  {
    id: 'beef-spinach-skillet',
    name: 'Beef & Spinach Rice Skillet',
    emoji: '🥩',
    description: 'Savoury ground beef, spinach and tomato stirred through rice.',
    difficulty: 'Intermediate', prepMinutes: 10, cookMinutes: 25, caloriesPerServing: 530, baseServings: 4,
    appliances: ['Stovetop'], foodGroups: ['Protein', 'Grains', 'Vegetables'], packedLunchFriendly: true,
    ingredients: [ing('beef', 450, 'g', 1000), ing('rice', 300, 'g', 150), ing('spinach', 150, 'g', 480), ing('tomatoes', 400, 'mL', 500)],
  },
  {
    id: 'herb-beef-loaf',
    name: 'Herbed Beef Loaf with Roasted Carrots',
    emoji: '🍖',
    description: 'A classic loaf that needs careful shaping and a long bake.',
    difficulty: 'Advanced', prepMinutes: 20, cookMinutes: 60, caloriesPerServing: 510, baseServings: 4,
    appliances: ['Oven'], foodGroups: ['Protein', 'Vegetables', 'Grains'], packedLunchFriendly: false,
    ingredients: [ing('beef', 900, 'g', 2000), ing('eggs', 2, 'count', 167), ing('bread', 4, 'slices', 250), ing('tomatoes', 400, 'mL', 500), ing('carrots', 500, 'g', 370)],
  },
  {
    id: 'citrus-fruit-bowl',
    name: 'Citrus Fruit Bowl',
    emoji: '🍊',
    description: 'Apple and banana tossed in orange juice. Naturally dairy-free and vegan.',
    difficulty: 'Easy', prepMinutes: 10, cookMinutes: 0, caloriesPerServing: 140, baseServings: 4,
    appliances: [], foodGroups: ['Fruit'], packedLunchFriendly: true,
    ingredients: [ing('apples', 3, 'count', 375), ing('bananas', 3, 'count', 600), ing('juice', 250, 'mL', 150)],
  },
];

export function getRecipe(id: string): Recipe | undefined {
  return RECIPES.find((r) => r.id === id);
}
