import { expect, test, type Page } from '@playwright/test';

const t = (page: Page, id: string) => page.getByTestId(id);

async function setBudget(page: Page, value: string) {
  await t(page, 'budget-input').fill(value);
  await t(page, 'budget-save').click();
}

/** Fill a numeric field and apply it (fields apply on blur / Enter). */
async function fillNumber(page: Page, id: string, value: string) {
  await t(page, id).fill(value);
  await t(page, id).press('Enter');
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test('household: 3 members with different ages and dietary needs are editable and retained after reload', async ({ page }) => {
  await t(page, 'tab-household').click();
  await fillNumber(page, 'member-count', '3');
  await expect(t(page, 'member-3')).toBeVisible();

  await t(page, 'member-1-name').fill('Pat');
  await fillNumber(page, 'member-1-age', '41');
  await t(page, 'restriction-1-Vegetarian').click();
  await fillNumber(page, 'member-2-age', '12');
  await t(page, 'allergy-2-Peanuts').click();
  await t(page, 'likes-2-input').fill('pasta');
  await t(page, 'likes-2-add').click();
  await fillNumber(page, 'member-3-age', '3');
  await t(page, 'dislikes-3-input').fill('spinach');
  await t(page, 'dislikes-3-add').click();

  await page.reload();
  await t(page, 'tab-household').click();
  await expect(t(page, 'member-count')).toHaveValue('3');
  await expect(t(page, 'member-1-name')).toHaveValue('Pat');
  await expect(t(page, 'member-1-age')).toHaveValue('41');
  await expect(t(page, 'member-2-age')).toHaveValue('12');
  await expect(t(page, 'member-3-age')).toHaveValue('3');
  await expect(t(page, 'restriction-1-Vegetarian')).toHaveAttribute('aria-pressed', 'true');
  await expect(t(page, 'allergy-2-Peanuts')).toHaveAttribute('aria-pressed', 'true');
  await expect(t(page, 'likes-2-list')).toContainText('pasta');
  await expect(t(page, 'dislikes-3-list')).toContainText('spinach');
});

test('household: valid meal/lunch/preference inputs kept; negative counts rejected', async ({ page }) => {
  await t(page, 'tab-household').click();
  await fillNumber(page, 'member-1-meals', '4');
  await fillNumber(page, 'member-1-lunches', '5');
  await t(page, 'appliance-Air fryer').click();
  await t(page, 'difficulty-Easy').click();
  await fillNumber(page, 'max-minutes', '30');
  await t(page, 'foodgroup-Protein').click();

  for (const id of ['member-1-meals', 'member-1-lunches', 'member-1-age', 'max-minutes', 'member-count']) {
    await t(page, id).fill('-2');
    await t(page, id).press('Enter');
    await expect(t(page, `${id}-error`)).toBeVisible();
  }

  await page.reload();
  await t(page, 'tab-household').click();
  await expect(t(page, 'member-1-meals')).toHaveValue('4');
  await expect(t(page, 'member-1-lunches')).toHaveValue('5');
  await expect(t(page, 'max-minutes')).toHaveValue('30');
  await expect(t(page, 'appliance-Air fryer')).toHaveAttribute('aria-pressed', 'true');
  await expect(t(page, 'difficulty-Easy')).toHaveAttribute('aria-checked', 'true');
  await expect(t(page, 'foodgroup-Protein')).toHaveAttribute('aria-pressed', 'true');
});

test('recipes: allergy + time limit filter results, calories shown, selection works and survives reload', async ({ page }) => {
  await t(page, 'tab-household').click();
  await t(page, 'allergy-1-Milk').click();
  await fillNumber(page, 'max-minutes', '30');
  await t(page, 'tab-recipes').click();

  await expect(t(page, 'recipe-spinach-scramble')).toHaveCount(0);
  await expect(t(page, 'recipe-slow-cooker-beef-stew')).toHaveCount(0);
  await expect(t(page, 'recipe-veggie-egg-fried-rice')).toBeVisible();
  await expect(t(page, 'calories-veggie-egg-fried-rice')).toHaveText('≈ 440 kcal per serving');
  await expect(t(page, 'recipe-disclaimer')).toContainText('not medical or nutritional advice');

  await t(page, 'select-veggie-egg-fried-rice').click();
  await expect(t(page, 'selected-veggie-egg-fried-rice')).toBeVisible();
  await page.reload();
  await t(page, 'tab-recipes').click();
  await expect(t(page, 'selected-veggie-egg-fried-rice')).toBeVisible();
});

test('recipe → list: ingredients, servings scaling, total and over-budget warning', async ({ page }) => {
  await setBudget(page, '50');
  await t(page, 'tab-recipes').click();
  await t(page, 'select-chicken-rice-bowl').click();
  await t(page, 'add-recipe-chicken-rice-bowl').click();
  await expect(t(page, 'total-value')).toHaveText('$38.46');
  await expect(t(page, 'remaining-value')).toHaveText('$11.54');
  await expect(t(page, 'qty-chicken')).toHaveText('1');

  for (let i = 0; i < 7; i++) await t(page, 'serv-inc-chicken-rice-bowl').click(); // 8 servings → 2 chicken packs
  await expect(t(page, 'qty-chicken')).toHaveText('2');
  await expect(t(page, 'total-value')).toHaveText('$51.45');
  await expect(t(page, 'alert-over')).toContainText('Over budget by $1.45');

  await t(page, 'remove-recipe-list-chicken-rice-bowl').click();
  await expect(t(page, 'total-value')).toHaveText('$0.00');
});

test('budget thresholds (requirements QA): $10 reached, +$1 over at $11, remove → reached again', async ({ page }) => {
  await setBudget(page, '10');
  await t(page, 'add-granola').click();
  await t(page, 'add-granola').click();
  await expect(t(page, 'total-value')).toHaveText('$10.00');
  await expect(t(page, 'remaining-value')).toHaveText('$0.00');
  await expect(t(page, 'alert-reached')).toBeVisible();
  await expect(t(page, 'alert-over')).toHaveCount(0);

  await t(page, 'add-bananas').click();
  await expect(t(page, 'total-value')).toHaveText('$11.00');
  await expect(t(page, 'alert-over')).toContainText('Over budget by $1.00');
  await expect(t(page, 'alert-reached')).toHaveCount(0);

  await t(page, 'remove-bananas').click();
  await expect(t(page, 'total-value')).toHaveText('$10.00');
  await expect(t(page, 'alert-reached')).toBeVisible();
});

test('lower-cost alternative can be swapped in', async ({ page }) => {
  await setBudget(page, '100');
  await t(page, 'add-chicken').click();
  await expect(t(page, 'swap-chicken')).toContainText('Save $4.00');
  await t(page, 'swap-btn-chicken').click();
  await expect(t(page, 'qty-beef')).toHaveText('1');
  await expect(t(page, 'total-value')).toHaveText('$8.99');
});

test('layout: no horizontal overflow on any tab; key budget numbers stay visible', async ({ page }) => {
  await setBudget(page, '100');
  await t(page, 'tab-household').click();
  await t(page, 'load-sample').click();
  for (const tab of ['shop', 'recipes', 'household']) {
    await t(page, `tab-${tab}`).click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `tab ${tab}`).toBeLessThanOrEqual(0);
    await page.evaluate(() => window.scrollTo(0, 0)); // the summary is sticky on desktop; on phones the bottom bar carries totals
    await expect(t(page, 'budget-value')).toBeInViewport();
    await expect(t(page, 'remaining-value')).toBeInViewport();
  }
});

test('layout: budget summary controls and stat tiles stay inside their card (no clipped content)', async ({ page }) => {
  await setBudget(page, '100');
  const clipped = await page.evaluate(() => {
    const summary = document.querySelector('.summary')!;
    // Compare with the content box: the bug pushed controls into the card's right padding.
    const contentRight = summary.getBoundingClientRect().right - parseFloat(getComputedStyle(summary).paddingRight);
    const targets = ['.summary .btn', '.summary input', ...Array.from(summary.querySelectorAll('.stat')).map((_, i) => `.summary .stat:nth-child(${i + 1})`)];
    return targets.filter((sel) => document.querySelector(sel)!.getBoundingClientRect().right > contentRight + 0.5);
  });
  expect(clipped).toEqual([]);
});

test('look and feel: plum header, green primary actions, pill buttons', async ({ page }) => {
  const add = t(page, 'add-milk');
  await expect(add).toHaveCSS('background-color', 'rgb(0, 122, 86)');
  await expect(add).toHaveCSS('color', 'rgb(255, 255, 255)');
  const radius = await add.evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius));
  expect(radius).toBeGreaterThanOrEqual(20); // pill
  await expect(page.locator('.masthead')).toHaveCSS('background-color', 'rgb(82, 16, 67)');
  await expect(page.locator('.intro')).toHaveCSS('background-color', 'rgb(0, 135, 95)');
  await expect(t(page, 'tab-shop')).toHaveCSS('border-bottom-color', 'rgb(255, 255, 255)');
  await expect(t(page, 'tab-recipes')).toHaveCSS('border-bottom-color', 'rgba(0, 0, 0, 0)');
});

test('look and feel: over-budget alert is red, reached is amber (never the green of buttons)', async ({ page }) => {
  await setBudget(page, '3.49');
  await t(page, 'add-bread').click();
  await expect(t(page, 'alert-reached')).toHaveCSS('border-top-color', 'rgb(232, 161, 58)');
  await t(page, 'add-pasta').click();
  await expect(t(page, 'alert-over')).toHaveCSS('background-color', 'rgb(196, 0, 0)');
});

test('header search filters products from any tab and the cart pill mirrors the list', async ({ page }) => {
  await t(page, 'tab-household').click();
  await t(page, 'search-input').fill('rice');
  await expect(t(page, 'tab-shop')).toHaveAttribute('aria-selected', 'true');
  await expect(t(page, 'product-grid').locator('> li')).toHaveCount(1);
  await t(page, 'add-rice').click();
  await expect(t(page, 'cart-count')).toHaveText('1 item');
  await expect(t(page, 'cart-total')).toHaveText('$10.99');
  await t(page, 'clear-search').click();
  await expect(t(page, 'product-grid').locator('> li')).toHaveCount(20);
});

test('layout: the shopping list never overlaps the pinned budget panel', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the list sits below the content on phones');
  await page.setViewportSize({ width: 1280, height: 900 });
  await setBudget(page, '100');
  await page.evaluate(() => window.scrollTo(0, 600));
  const { dockBottom, listTop } = await page.evaluate(() => ({
    dockBottom: document.querySelector('.dock')!.getBoundingClientRect().bottom,
    listTop: document.querySelector('aside')!.getBoundingClientRect().top,
  }));
  expect(listTop).toBeGreaterThanOrEqual(dockBottom - 0.5);
});
