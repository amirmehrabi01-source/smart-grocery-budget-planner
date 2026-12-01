import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

type User = ReturnType<typeof userEvent.setup>;

const text = (id: string) => screen.getByTestId(id).textContent;
const tid = (id: string) => screen.getByTestId(id);
const maybe = (id: string) => screen.queryByTestId(id);

/** The applied (validated) household as saved by the app, independent of what is typed in the inputs. */
const savedHousehold = () => JSON.parse(localStorage.getItem('sgbp.v1') ?? '{}').household;

async function setBudget(user: User, value: string) {
  const input = tid('budget-input');
  await user.clear(input);
  await user.type(input, value);
  await user.click(tid('budget-save'));
}

/** Type into a numeric field and apply it (blur-committed fields need Enter). */
async function fill(user: User, id: string, value: string) {
  const input = tid(id);
  await user.clear(input);
  if (value) await user.type(input, value);
  await user.tab();
}

describe('tabs and layout', () => {
  it('shows products by default and switches between sections without losing the list', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(document.getElementById('panel-shop')).toBeVisible();
    expect(document.getElementById('panel-recipes')).not.toBeVisible();
    await user.click(tid('add-milk'));
    await user.click(tid('tab-household'));
    expect(screen.getByRole('heading', { name: 'Household setup' })).toBeVisible();
    await user.click(tid('tab-recipes'));
    expect(screen.getByRole('heading', { name: 'Recipes' })).toBeVisible();
    expect(text('qty-milk')).toBe('1'); // list stays visible beside every tab
    expect(text('total-value')).toBe('$5.49');
  });
});

describe('Household setup (FR-10 to FR-20)', () => {
  it('QA: 3 members with different ages and dietary preferences stay editable and retained', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(tid('tab-household'));
    await fill(user, 'member-count', '3');
    expect(tid('member-1')).toBeInTheDocument();
    expect(tid('member-2')).toBeInTheDocument();
    expect(tid('member-3')).toBeInTheDocument();
    expect(maybe('member-4')).not.toBeInTheDocument();

    await user.type(tid('member-1-name'), 'Pat');
    await fill(user, 'member-1-age', '41');
    await user.click(tid('restriction-1-Vegetarian'));

    await fill(user, 'member-2-age', '12');
    await user.click(tid('allergy-2-Peanuts'));
    await user.click(tid('allergy-2-Milk'));
    await user.type(tid('likes-2-input'), 'Pasta');
    await user.click(tid('likes-2-add'));

    await fill(user, 'member-3-age', '3');
    await user.click(tid('restriction-3-Gluten-free'));
    await user.type(tid('dislikes-3-input'), 'spinach{Enter}');

    // Edit a value later; the others are unaffected.
    await fill(user, 'member-1-age', '42');

    expect(tid('member-1-age')).toHaveValue('42');
    expect(tid('member-2-age')).toHaveValue('12');
    expect(tid('member-3-age')).toHaveValue('3');
    expect(tid('member-1-name')).toHaveValue('Pat');
    expect(tid('restriction-1-Vegetarian')).toHaveAttribute('aria-pressed', 'true');
    expect(tid('restriction-2-Vegetarian')).toHaveAttribute('aria-pressed', 'false');
    expect(tid('allergy-2-Peanuts')).toHaveAttribute('aria-pressed', 'true');
    expect(tid('allergy-2-Milk')).toHaveAttribute('aria-pressed', 'true');
    expect(within(tid('likes-2-list')).getByText('pasta')).toBeInTheDocument();
    expect(within(tid('dislikes-3-list')).getByText('spinach')).toBeInTheDocument();
    expect(tid('restriction-3-Gluten-free')).toHaveAttribute('aria-pressed', 'true');

    // Retained when moving between sections and after a reload.
    await user.click(tid('tab-shop'));
    await user.click(tid('tab-household'));
    expect(tid('member-2-age')).toHaveValue('12');
  });

  it('retains household data across a reload (saved locally)', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await user.click(tid('load-sample'));
    unmount();
    render(<App />);
    expect(tid('member-count')).toHaveValue('3');
    expect(tid('member-3-age')).toHaveValue('9');
    expect(tid('allergy-3-Peanuts')).toHaveAttribute('aria-pressed', 'true');
    expect(tid('appliance-Oven')).toHaveAttribute('aria-pressed', 'true');
    expect(tid('max-minutes')).toHaveValue('60');
  });

  it('rejects negative, decimal and non-numeric counts with a message and keeps the last valid value', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(tid('tab-household'));
    await fill(user, 'member-1-age', '30');

    const applied = (id: string) => {
      const h = savedHousehold();
      const m = h.members[0];
      return { 'member-1-age': m.age, 'member-1-meals': m.mealsPerDay, 'member-1-lunches': m.packedLunchesPerWeek, 'max-minutes': h.maxMinutes }[id];
    };
    expect(applied('member-1-age')).toBe(30);

    for (const [id, bad, valid] of [
      ['member-1-age', '-3', 30],
      ['member-1-age', '2.5', 30],
      ['member-1-age', 'abc', 30],
      ['member-1-age', '121', 30],
      ['member-1-meals', '-1', 3],
      ['member-1-meals', '0', 3],
      ['member-1-meals', '9', 3],
      ['member-1-lunches', '-2', 0],
      ['member-1-lunches', '8', 0],
      ['max-minutes', '-5', null],
      ['max-minutes', '3', null],
    ] as const) {
      const input = tid(id);
      await user.clear(input);
      await user.type(input, bad);
      expect(tid(`${id}-error`), `${id}=${bad}`).toBeInTheDocument();
      expect(input).toHaveAttribute('aria-invalid', 'true');
      await user.tab();
      // The invalid value was never applied: the saved household still holds the last valid value.
      expect(applied(id), `${id}=${bad}`).toBe(valid);
    }
  });

  it('rejects an invalid family size and keeps the current number of profiles', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(tid('tab-household'));
    await fill(user, 'member-count', '2');
    for (const bad of ['0', '-1', '13', 'two']) {
      const input = tid('member-count');
      await user.clear(input);
      await user.type(input, bad);
      expect(tid('member-count-error')).toBeInTheDocument();
      await user.tab();
      expect(maybe('member-3')).not.toBeInTheDocument();
      expect(tid('member-2')).toBeInTheDocument();
    }
  });

  it('accepts meals per day, packed lunches, appliances, complexity, time and food groups', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(tid('tab-household'));
    await fill(user, 'member-1-meals', '4');
    await fill(user, 'member-1-lunches', '5');
    await user.click(tid('appliance-Air fryer'));
    await user.click(tid('appliance-Oven'));
    await user.click(tid('difficulty-Easy'));
    await fill(user, 'max-minutes', '30');
    await user.click(tid('foodgroup-Protein'));
    await user.click(tid('foodgroup-Vegetables'));

    expect(tid('member-1-meals')).toHaveValue('4');
    expect(tid('member-1-lunches')).toHaveValue('5');
    expect(text('household-totals')).toContain('28');
    expect(text('household-totals')).toContain('5');
    expect(tid('appliance-Air fryer')).toHaveAttribute('aria-pressed', 'true');
    expect(tid('difficulty-Easy')).toHaveAttribute('aria-checked', 'true');
    expect(tid('difficulty-Any')).toHaveAttribute('aria-checked', 'false');
    expect(tid('max-minutes')).toHaveValue('30');
    expect(tid('foodgroup-Protein')).toHaveAttribute('aria-pressed', 'true');

    // The time limit is optional and can be cleared again.
    await fill(user, 'max-minutes', '');
    expect(maybe('max-minutes-error')).not.toBeInTheDocument();
  });

  it('likes/dislikes: rejects blanks and duplicates, and tags can be removed', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(tid('tab-household'));
    await user.click(tid('likes-1-add'));
    expect(screen.getByRole('alert')).toHaveTextContent(/type a food/i);
    await user.type(tid('likes-1-input'), 'Fish{Enter}');
    await user.type(tid('likes-1-input'), 'fish{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent(/already/i);
    expect(within(tid('likes-1-list')).getAllByRole('listitem')).toHaveLength(1);
    await user.click(tid('likes-1-remove-fish'));
    expect(maybe('likes-1-list')).not.toBeInTheDocument();
  });
});

describe('Recipes (FR-21 to FR-26)', () => {
  it('shows the full recipe catalog with calories per serving and the disclaimer', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(tid('tab-recipes'));
    expect(tid('recipe-grid').children.length).toBeGreaterThanOrEqual(15);
    expect(text('calories-chicken-rice-bowl')).toBe('≈ 520 kcal per serving');
    expect(text('recipe-disclaimer')).toMatch(/not medical or nutritional advice/i);
    expect(text('recipe-disclaimer')).toMatch(/not guaranteed/i);
    expect(within(tid('recipe-sheet-pan-chicken')).getByText('Gluten-free')).toBeInTheDocument();
    expect(text('allergens-yogurt-parfait')).toMatch(/may contain:\s*peanuts/i);
  });

  it('QA: declared allergy + time limit filters recipes; calories are shown; selection works', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(tid('tab-household'));
    await user.click(tid('allergy-1-Milk'));
    await fill(user, 'max-minutes', '30');
    await user.click(tid('tab-recipes'));

    const grid = tid('recipe-grid');
    expect(maybe('recipe-spinach-scramble')).not.toBeInTheDocument(); // milk
    expect(maybe('recipe-slow-cooker-beef-stew')).not.toBeInTheDocument(); // 375 min
    expect(tid('recipe-veggie-egg-fried-rice')).toBeInTheDocument(); // 25 min, milk-free
    for (const card of Array.from(grid.children)) {
      expect(within(card as HTMLElement).getByText(/kcal per serving/)).toBeInTheDocument();
    }
    expect(text('hidden-spinach-scramble')).toMatch(/milk/i);
    expect(text('recipe-count')).toMatch(/Showing \d+ of \d+ recipes/);

    await user.click(tid('select-veggie-egg-fried-rice'));
    expect(tid('selected-veggie-egg-fried-rice')).toBeInTheDocument();
    expect(tid('select-veggie-egg-fried-rice')).toHaveAttribute('aria-pressed', 'true');
    expect(text('servings-veggie-egg-fried-rice')).toBe('1'); // default = household size
  });

  it('keeps a selection when switching tabs and after a reload', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await user.click(tid('tab-recipes'));
    await user.click(tid('select-yogurt-parfait'));
    await user.click(tid('tab-shop'));
    await user.click(tid('tab-recipes'));
    expect(tid('selected-yogurt-parfait')).toBeInTheDocument();
    unmount();
    render(<App />);
    await user.click(tid('tab-recipes'));
    expect(tid('selected-yogurt-parfait')).toBeInTheDocument();
  });

  it('no-match state is friendly, and hidden recipes are explained', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(tid('tab-household'));
    await user.click(tid('restriction-1-Vegan'));
    await user.click(tid('allergy-1-Wheat'));
    await user.click(tid('allergy-1-Eggs'));
    await user.click(tid('foodgroup-Protein'));
    await user.click(tid('tab-recipes'));
    expect(tid('no-recipes')).toBeInTheDocument();
    expect(maybe('recipe-grid')).not.toBeInTheDocument();
    expect(tid('hidden-recipes')).toBeInTheDocument();
  });

  it('optional filters can be toggled off but allergy filters stay on', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(tid('tab-household'));
    await user.click(tid('allergy-1-Peanuts'));
    await user.click(tid('difficulty-Easy'));
    await user.click(tid('tab-recipes'));
    expect(maybe('recipe-herb-beef-loaf')).not.toBeInTheDocument(); // advanced
    await user.click(tid('filter-toggle-difficulty'));
    expect(tid('recipe-herb-beef-loaf')).toBeInTheDocument();
    expect(maybe('recipe-yogurt-parfait')).not.toBeInTheDocument(); // peanuts: always on
    expect(text('safety-filters')).toMatch(/peanuts/i);
  });

  it('adding a recipe puts its ingredients on the list and updates the total (FR-25)', async () => {
    const user = userEvent.setup();
    render(<App />);
    await setBudget(user, '100');
    await user.click(tid('tab-recipes'));
    await user.click(tid('select-chicken-rice-bowl'));
    await user.click(tid('add-recipe-chicken-rice-bowl'));
    expect(text('qty-chicken')).toBe('1');
    expect(text('qty-rice')).toBe('1');
    expect(text('qty-carrots')).toBe('1');
    expect(text('qty-oil')).toBe('1');
    expect(text('total-value')).toBe('$38.46');
    expect(text('remaining-value')).toBe('$61.54');
    expect(tid('in-list-chicken-rice-bowl')).toBeInTheDocument();
    expect(tid('recipe-flag-chicken')).toBeInTheDocument();

    // Adding again does nothing new (button replaced by "in list"), removing takes ingredients back out.
    expect(maybe('add-recipe-chicken-rice-bowl')).not.toBeInTheDocument();
    await user.click(tid('remove-recipe-list-chicken-rice-bowl'));
    expect(text('total-value')).toBe('$0.00');
    expect(tid('empty-list')).toBeInTheDocument();
  });

  it('adjusting servings re-scales ingredient quantities and the total (FR-26)', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(tid('tab-recipes'));
    await user.click(tid('select-chicken-rice-bowl'));
    await user.click(tid('add-recipe-chicken-rice-bowl'));
    expect(text('servings-chicken-rice-bowl')).toBe('1');

    const list = () => within(tid('selected-ingredients-chicken-rice-bowl')).getAllByRole('listitem').map((li) => li.textContent);
    // Servings 1: 125 g chicken.
    await user.click(within(tid('selected-chicken-rice-bowl')).getByText(/Ingredients for 1 serving/));
    expect(list()[0]).toMatch(/^125 g Chicken Breast/);

    for (let i = 0; i < 7; i++) await user.click(tid('serv-inc-chicken-rice-bowl'));
    expect(text('servings-chicken-rice-bowl')).toBe('8');
    expect(list()[0]).toMatch(/^1000 g Chicken Breast/);
    expect(text('qty-chicken')).toBe('2'); // 1.4 packs rounds up
    expect(text('total-value')).toBe('$51.45'); // + one more chicken pack ($12.99)

    for (let i = 0; i < 7; i++) await user.click(tid('serv-dec-chicken-rice-bowl'));
    expect(text('qty-chicken')).toBe('1');
    expect(tid('serv-dec-chicken-rice-bowl')).toBeDisabled();
    expect(text('total-value')).toBe('$38.46');
  });

  it('removing a selected recipe removes its ingredients but keeps manual items', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(tid('add-bread'));
    await user.click(tid('tab-recipes'));
    await user.click(tid('select-chicken-rice-bowl'));
    await user.click(tid('add-recipe-chicken-rice-bowl'));
    await user.click(tid('deselect-chicken-rice-bowl'));
    expect(maybe('selected-chicken-rice-bowl')).not.toBeInTheDocument();
    expect(text('qty-bread')).toBe('1');
    expect(maybe('list-item-chicken')).not.toBeInTheDocument();
    expect(text('total-value')).toBe('$3.49');
  });

  it('sample household filters recipes the way the profile says (peanut allergy, pescatarian, time, appliances)', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(tid('tab-household'));
    await user.click(tid('load-sample'));
    await user.click(tid('tab-recipes'));
    expect(maybe('recipe-sheet-pan-chicken')).not.toBeInTheDocument(); // pescatarian household
    expect(maybe('recipe-yogurt-parfait')).not.toBeInTheDocument(); // peanut allergy
    expect(maybe('recipe-slow-cooker-beef-stew')).not.toBeInTheDocument(); // no slow cooker
    expect(maybe('recipe-baked-salmon-rice')).not.toBeInTheDocument(); // Jordan dislikes spinach
    expect(text('hidden-baked-salmon-rice')).toMatch(/spinach/);
    expect(tid('recipe-tomato-cheddar-bagel-melts')).toBeInTheDocument();
  });

  it('shows which household likes a recipe matches and ranks those recipes first', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(tid('tab-household'));
    await user.type(tid('likes-1-input'), 'banana{Enter}');
    await user.click(tid('tab-recipes'));
    expect(tid('liked-yogurt-parfait')).toHaveTextContent('banana');
    expect(tid('recipe-grid').firstElementChild).toHaveAttribute('data-testid', expect.stringMatching(/^recipe-(yogurt-parfait|banana-yogurt-smoothie|citrus-fruit-bowl)$/));
    expect(maybe('liked-chicken-rice-bowl')).not.toBeInTheDocument();
  });
});

describe('Budget alerts for recipe + product planning (FR-18, FR-27; QA cases in the requirements)', () => {
  it('QA: $10 budget + $10 of groceries → "Budget reached", $0 remaining', async () => {
    const user = userEvent.setup();
    render(<App />);
    await setBudget(user, '10');
    await user.click(tid('add-granola'));
    await user.click(tid('add-granola'));
    expect(text('total-value')).toBe('$10.00');
    expect(text('remaining-value')).toBe('$0.00');
    expect(tid('alert-reached')).toBeInTheDocument();
    expect(maybe('alert-over')).not.toBeInTheDocument();
  });

  it('QA: add $1 more → over-budget at $11; remove it → reached at $10', async () => {
    const user = userEvent.setup();
    render(<App />);
    await setBudget(user, '10');
    await user.click(tid('add-granola'));
    await user.click(tid('add-granola'));
    await user.click(tid('add-bananas'));
    expect(text('total-value')).toBe('$11.00');
    expect(tid('alert-over')).toHaveTextContent('Over budget by $1.00');
    expect(maybe('alert-reached')).not.toBeInTheDocument();
    await user.click(tid('remove-bananas'));
    expect(text('total-value')).toBe('$10.00');
    expect(tid('alert-reached')).toBeInTheDocument();
    expect(maybe('alert-over')).not.toBeInTheDocument();
  });

  it('a recipe that pushes the list past the budget triggers the over-budget warning', async () => {
    const user = userEvent.setup();
    render(<App />);
    await setBudget(user, '20');
    await user.click(tid('tab-recipes'));
    await user.click(tid('select-chicken-rice-bowl'));
    await user.click(tid('add-recipe-chicken-rice-bowl'));
    expect(tid('alert-over')).toHaveTextContent('Over budget by $18.46');
  });
});

describe('Lower-cost alternatives (FR-08)', () => {
  it('suggests a cheaper swap with the saving, and swapping updates the total', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(tid('add-chicken'));
    await user.click(tid('add-chicken'));
    expect(tid('swap-chicken')).toHaveTextContent('Save $8.00');
    expect(tid('swap-chicken')).toHaveTextContent('Lean Ground Beef');
    await user.click(tid('swap-btn-chicken'));
    expect(maybe('list-item-chicken')).not.toBeInTheDocument();
    expect(text('qty-beef')).toBe('2');
    expect(text('total-value')).toBe('$17.98');
    expect(maybe('swap-beef')).not.toBeInTheDocument(); // already the cheapest in its group
  });

  it('does not suggest items that break the household restrictions', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(tid('tab-household'));
    await user.click(tid('restriction-1-Gluten-free'));
    await user.click(tid('tab-shop'));
    await user.click(tid('add-rice'));
    expect(maybe('swap-rice')).not.toBeInTheDocument(); // pasta contains wheat
  });
});

describe('Product cards use an in-card quantity stepper', () => {
  it('shows Add, then a stepper that increments, decrements and removes at 1', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(maybe('card-qty-milk')).not.toBeInTheDocument();
    await user.click(tid('add-milk'));
    expect(text('card-qty-milk')).toBe('1');
    await user.click(tid('add-milk'));
    expect(text('card-qty-milk')).toBe('2');
    expect(text('qty-milk')).toBe('2');
    await user.click(tid('card-dec-milk'));
    expect(text('qty-milk')).toBe('1');
    await user.click(tid('card-dec-milk'));
    expect(maybe('list-item-milk')).not.toBeInTheDocument();
    expect(maybe('card-qty-milk')).not.toBeInTheDocument();
  });
});

describe('Persistence', () => {
  it('older saved data without household fields still loads', () => {
    localStorage.setItem('sgbp.v1', JSON.stringify({ budgetCents: 5000, items: [{ productId: 'milk', quantity: 2 }] }));
    render(<App />);
    expect(text('budget-value')).toBe('$50.00');
    expect(text('total-value')).toBe('$10.98');
  });

  it('corrupted household data falls back safely', () => {
    localStorage.setItem('sgbp.v1', JSON.stringify({ budgetCents: 5000, items: [], household: { members: [{ age: -1, allergies: ['Bogus'] }] }, selectedRecipes: [{ recipeId: 'nope', servings: 3 }] }));
    render(<App />);
    expect(text('budget-value')).toBe('$50.00');
  });
});
