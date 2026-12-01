import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

async function setBudget(user: ReturnType<typeof userEvent.setup>, value: string) {
  const input = screen.getByTestId('budget-input');
  await user.clear(input);
  if (value) await user.type(input, value);
  await user.click(screen.getByTestId('budget-save'));
}

const text = (id: string) => screen.getByTestId(id).textContent;

describe('Smart Grocery Budget Planner (component level)', () => {
  it('starts empty with $0.00 total and a prompt to set a budget (AC-10)', () => {
    render(<App />);
    expect(text('total-value')).toBe('$0.00');
    expect(text('budget-value')).toBe('Not set');
    expect(screen.getByTestId('empty-list')).toBeInTheDocument();
    expect(screen.getByTestId('alert-none')).toBeInTheDocument();
    expect(screen.getByTestId('product-grid').children).toHaveLength(20);
  });

  it('QA-1: $100 budget + $5-ish product → total and remaining update (AC-01, AC-03, AC-07, AC-09)', async () => {
    const user = userEvent.setup();
    render(<App />);
    await setBudget(user, '100');
    await user.click(screen.getByTestId('add-bread')); // $3.49
    expect(text('total-value')).toBe('$3.49');
    expect(text('remaining-value')).toBe('$96.51');
    expect(text('budget-value')).toBe('$100.00');
  });

  it('QA-2: removing the product returns to $0 total and full remaining (AC-08)', async () => {
    const user = userEvent.setup();
    render(<App />);
    await setBudget(user, '100');
    await user.click(screen.getByTestId('add-bread'));
    await user.click(screen.getByTestId('remove-bread'));
    expect(text('total-value')).toBe('$0.00');
    expect(text('remaining-value')).toBe('$100.00');
    expect(screen.getByTestId('empty-list')).toBeInTheDocument();
  });

  it('QA-3: quantity change updates the total (AC-11)', async () => {
    const user = userEvent.setup();
    render(<App />);
    await setBudget(user, '100');
    await user.click(screen.getByTestId('add-eggs')); // $4.99
    await user.click(screen.getByTestId('inc-eggs'));
    await user.click(screen.getByTestId('inc-eggs'));
    expect(text('qty-eggs')).toBe('3');
    expect(text('total-value')).toBe('$14.97');
    expect(text('remaining-value')).toBe('$85.03');
    await user.click(screen.getByTestId('dec-eggs'));
    expect(text('total-value')).toBe('$9.98');
  });

  it('adding the same product twice increments quantity instead of duplicating', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('add-milk'));
    await user.click(screen.getByTestId('add-milk'));
    expect(text('qty-milk')).toBe('2');
    expect(text('total-value')).toBe('$10.98');
  });

  it('decrease is disabled at quantity 1', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('add-milk'));
    expect(screen.getByTestId('dec-milk')).toBeDisabled();
  });

  it('QA-4: over budget shows a distinct warning with the overage (AC-04)', async () => {
    const user = userEvent.setup();
    render(<App />);
    await setBudget(user, '10');
    await user.click(screen.getByTestId('add-chicken')); // $12.99
    expect(screen.getByTestId('alert-over')).toHaveTextContent('Over budget by $2.99');
    expect(screen.queryByTestId('alert-reached')).not.toBeInTheDocument();
    expect(text('remaining-value')).toBe('$2.99'); // shown as magnitude under an "Over budget" label
  });

  it('reached alert at exactly 100%, over alert above, reached again after removal (AC-04)', async () => {
    const user = userEvent.setup();
    render(<App />);
    // Budget equal to the price of a single item makes "exactly 100%" easy to hit.
    await setBudget(user, '3.49');
    await user.click(screen.getByTestId('add-bread'));
    expect(screen.getByTestId('alert-reached')).toBeInTheDocument();
    expect(screen.queryByTestId('alert-over')).not.toBeInTheDocument();
    expect(text('remaining-value')).toBe('$0.00');
    expect(text('utilization')).toBe('100.00% of budget used');

    await user.click(screen.getByTestId('add-pasta')); // +$2.29 → over
    expect(screen.getByTestId('alert-over')).toBeInTheDocument();
    expect(screen.queryByTestId('alert-reached')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('remove-pasta'));
    expect(screen.getByTestId('alert-reached')).toBeInTheDocument();
    expect(screen.queryByTestId('alert-over')).not.toBeInTheDocument();
  });

  it('lowering the budget below the current total triggers the over alert (edit anytime, AC-02)', async () => {
    const user = userEvent.setup();
    render(<App />);
    await setBudget(user, '100');
    await user.click(screen.getByTestId('add-salmon')); // $14.99
    await setBudget(user, '10');
    expect(screen.getByTestId('alert-over')).toHaveTextContent('$4.99');
  });

  it.each(['-20', 'abc', '', '0', '10.999'])('QA-5: rejects invalid budget %j and keeps the previous value (AC-05)', async (bad) => {
    const user = userEvent.setup();
    render(<App />);
    await setBudget(user, '100');
    await setBudget(user, bad);
    expect(screen.getByTestId('budget-error')).toBeInTheDocument();
    expect(text('budget-value')).toBe('$100.00');
  });

  it('clears the validation error as soon as the user edits the field', async () => {
    const user = userEvent.setup();
    render(<App />);
    await setBudget(user, '-1');
    expect(screen.getByTestId('budget-error')).toBeInTheDocument();
    await user.type(screen.getByTestId('budget-input'), '5');
    expect(screen.queryByTestId('budget-error')).not.toBeInTheDocument();
  });

  it('filters the catalog by category and can return to All (FR-07)', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('filter-Dairy & Eggs'));
    const grid = screen.getByTestId('product-grid');
    expect(grid.children).toHaveLength(4);
    expect(within(grid).getByText('Maple Valley 2% Milk')).toBeInTheDocument();
    expect(within(grid).queryByText('Chicken Breast')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('filter-All'));
    expect(grid.children).toHaveLength(20);
  });

  it('product cards show name, price and category (AC-06)', () => {
    render(<App />);
    const card = screen.getByTestId('product-milk');
    expect(within(card).getByText('Maple Valley 2% Milk')).toBeInTheDocument();
    expect(within(card).getByText('$5.49')).toBeInTheDocument();
    expect(within(card).getByText('Dairy & Eggs')).toBeInTheDocument();
  });

  it('example basket from the requirements totals $32.45 on a $100 budget with 32.45% used', async () => {
    const user = userEvent.setup();
    render(<App />);
    await setBudget(user, '100');
    await user.click(screen.getByTestId('add-milk'));
    await user.click(screen.getByTestId('add-milk'));
    await user.click(screen.getByTestId('add-eggs'));
    await user.click(screen.getByTestId('add-chicken'));
    await user.click(screen.getByTestId('add-bread'));
    expect(text('total-value')).toBe('$32.45');
    expect(text('remaining-value')).toBe('$67.55');
    expect(text('utilization')).toBe('32.45% of budget used');
  });

  it('persists budget and list across reloads (FR-09)', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<App />);
    await setBudget(user, '80');
    await user.click(screen.getByTestId('add-rice'));
    unmount();

    render(<App />);
    expect(text('budget-value')).toBe('$80.00');
    expect(text('total-value')).toBe('$10.99');
  });

  it('recovers from corrupted saved data', () => {
    localStorage.setItem('sgbp.v1', '{not json');
    render(<App />);
    expect(text('total-value')).toBe('$0.00');
  });
});

describe('header search, cart pill and navigation', () => {
  it('search narrows the catalog, switches to the shop tab and can be cleared', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('tab-household'));
    await user.type(screen.getByTestId('search-input'), 'rice');

    expect(screen.getByTestId('tab-shop')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('product-grid').children).toHaveLength(1);
    expect(screen.getByTestId('product-rice')).toBeInTheDocument();
    expect(text('catalog-count')).toContain('1 of 20 products match');

    await user.click(screen.getByTestId('clear-search'));
    expect(screen.getByTestId('search-input')).toHaveValue('');
    expect(screen.getByTestId('product-grid').children).toHaveLength(20);
  });

  it('search combines with the category filter and shows a message when nothing matches', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('filter-Bakery'));
    await user.type(screen.getByTestId('search-input'), 'rice');
    expect(screen.queryByTestId('product-grid')).not.toBeInTheDocument();
    expect(screen.getByTestId('no-products')).toHaveTextContent('in Bakery');

    await user.clear(screen.getByTestId('search-input'));
    await user.type(screen.getByTestId('search-input'), 'bread');
    expect(screen.getByTestId('product-grid').children).toHaveLength(1);
  });

  it('products found by search can be added and still update the totals', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByTestId('search-input'), 'eggs');
    await user.click(screen.getByTestId('add-eggs'));
    expect(text('total-value')).toBe('$4.99');
    expect(screen.getByTestId('product-eggs')).toHaveClass('card--in-list');
  });

  it('the cart pill mirrors the item count and total', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(text('cart-count')).toBe('0 items');
    expect(text('cart-total')).toBe('$0.00');
    await user.click(screen.getByTestId('add-bread'));
    expect(text('cart-count')).toBe('1 item');
    await user.click(screen.getByTestId('add-bread'));
    expect(text('cart-count')).toBe('2 items');
    expect(text('cart-total')).toBe('$6.98');
    expect(text('total-value')).toBe('$6.98');
  });

  it('header tabs are labelled Shop groceries, Meal planner and Household', () => {
    render(<App />);
    expect(screen.getByRole('tab', { name: 'Shop groceries' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Meal planner' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Household' })).toBeInTheDocument();
  });
});
