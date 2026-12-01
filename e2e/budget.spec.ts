import { expect, test, type Page } from '@playwright/test';

const t = (page: Page, id: string) => page.getByTestId(id);

async function setBudget(page: Page, value: string) {
  await t(page, 'budget-input').fill(value);
  await t(page, 'budget-save').click();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('core journey: set budget → browse → add/remove → total', async ({ page }) => {
  await expect(page).toHaveTitle(/Smart Grocery Budget Planner/);
  await expect(t(page, 'total-value')).toHaveText('$0.00'); // AC-10
  await expect(t(page, 'product-grid').locator('> li')).toHaveCount(20);

  await setBudget(page, '100');
  await expect(t(page, 'budget-value')).toHaveText('$100.00');
  await expect(t(page, 'remaining-value')).toHaveText('$100.00');

  await t(page, 'add-milk').click();
  await t(page, 'add-milk').click();
  await t(page, 'add-eggs').click();
  await t(page, 'add-chicken').click();
  await t(page, 'add-bread').click();

  // Example basket from the requirements
  await expect(t(page, 'total-value')).toHaveText('$32.45');
  await expect(t(page, 'remaining-value')).toHaveText('$67.55');
  await expect(t(page, 'utilization')).toHaveText('32.45% of budget used');

  await t(page, 'remove-chicken').click();
  await expect(t(page, 'total-value')).toHaveText('$19.46');
  await expect(t(page, 'list-item-chicken')).toHaveCount(0);
});

test('QA: $100 budget, add item, remove item, change quantity', async ({ page }) => {
  await setBudget(page, '100');
  await t(page, 'add-eggs').click(); // $4.99
  await expect(t(page, 'total-value')).toHaveText('$4.99');
  await expect(t(page, 'remaining-value')).toHaveText('$95.01');

  await t(page, 'remove-eggs').click();
  await expect(t(page, 'total-value')).toHaveText('$0.00');
  await expect(t(page, 'remaining-value')).toHaveText('$100.00');

  await t(page, 'add-eggs').click();
  await t(page, 'inc-eggs').click();
  await t(page, 'inc-eggs').click();
  await expect(t(page, 'qty-eggs')).toHaveText('3');
  await expect(t(page, 'total-value')).toHaveText('$14.97');
  await expect(t(page, 'remaining-value')).toHaveText('$85.03');
});

test('budget alerts: reached at exactly 100% is distinct from over budget', async ({ page }) => {
  await setBudget(page, '3.49');
  await t(page, 'add-bread').click(); // exactly $3.49
  await expect(t(page, 'alert-reached')).toBeVisible();
  await expect(t(page, 'alert-over')).toHaveCount(0);
  await expect(t(page, 'remaining-value')).toHaveText('$0.00');
  await expect(t(page, 'utilization')).toHaveText('100.00% of budget used');

  await t(page, 'add-pasta').click(); // +$2.29
  await expect(t(page, 'alert-over')).toBeVisible();
  await expect(t(page, 'alert-over')).toContainText('Over budget by $2.29');
  await expect(t(page, 'alert-reached')).toHaveCount(0);

  await t(page, 'remove-pasta').click();
  await expect(t(page, 'alert-reached')).toBeVisible();
  await expect(t(page, 'alert-over')).toHaveCount(0);
});

test('QA: $10 budget with $15+ of groceries shows a warning', async ({ page }) => {
  await setBudget(page, '10');
  await t(page, 'add-salmon').click(); // $14.99
  await expect(t(page, 'alert-over')).toContainText('Over budget by $4.99');
});

test('invalid budgets are rejected with a message and the old value is kept', async ({ page }) => {
  await setBudget(page, '100');
  for (const bad of ['-20', 'abc', '', '0', '12.345']) {
    await setBudget(page, bad);
    await expect(t(page, 'budget-error')).toBeVisible();
    await expect(t(page, 'budget-value')).toHaveText('$100.00');
  }
  await setBudget(page, '120.50'); // editable at any time
  await expect(t(page, 'budget-error')).toHaveCount(0);
  await expect(t(page, 'budget-value')).toHaveText('$120.50');
});

test('category filter narrows the catalog', async ({ page }) => {
  await t(page, 'filter-Bakery').click();
  await expect(t(page, 'product-grid').locator('> li')).toHaveCount(2);
  await expect(t(page, 'product-bread')).toBeVisible();
  await expect(t(page, 'product-milk')).toHaveCount(0);
  await t(page, 'filter-All').click();
  await expect(t(page, 'product-grid').locator('> li')).toHaveCount(20);
});

test('budget and list survive a page reload', async ({ page }) => {
  await setBudget(page, '80');
  await t(page, 'add-rice').click();
  await page.reload();
  await expect(t(page, 'budget-value')).toHaveText('$80.00');
  await expect(t(page, 'total-value')).toHaveText('$10.99');
  await expect(t(page, 'qty-rice')).toHaveText('1');
});

test('layout: no horizontal overflow, key numbers visible', async ({ page }) => {
  await setBudget(page, '100');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await expect(t(page, 'budget-value')).toBeInViewport();
  await expect(t(page, 'total-value')).toBeInViewport();
  await expect(t(page, 'remaining-value')).toBeInViewport();
});

test('mobile bar mirrors totals on small screens only', async ({ page, isMobile }) => {
  await setBudget(page, '100');
  await t(page, 'add-bread').click();
  const bar = t(page, 'mobile-bar');
  if (isMobile) {
    await expect(bar).toBeVisible();
    await expect(bar).toContainText('$3.49');
    await expect(bar).toContainText('$96.51 left');
  } else {
    await expect(bar).toBeHidden();
  }
});
