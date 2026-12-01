import { test, type Page } from '@playwright/test';

/** Not part of the regular suite: run with `SCREENSHOTS=1 npx playwright test e2e/screenshots.spec.ts`. */
test.skip(!process.env.SCREENSHOTS, 'screenshots are generated on demand');

const t = (page: Page, id: string) => page.getByTestId(id);
const OUT = 'docs/screenshots';

/** Capture from the top of the page so the header, intro band and budget panel are in frame. */
async function shoot(page: Page, path: string) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  await page.screenshot({ path, fullPage: false });
}

test('capture key views', async ({ page, isMobile }, info) => {
  const name = (n: string) => `${OUT}/${info.project.name}-${n}.png`;
  if (!isMobile) await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  await t(page, 'budget-input').fill('100');
  await t(page, 'budget-save').click();
  for (const id of ['milk', 'milk', 'eggs', 'chicken', 'bread']) await t(page, `add-${id}`).click();
  await shoot(page, name('1-products'));

  await t(page, 'tab-household').click();
  await t(page, 'load-sample').click();
  await shoot(page, name('2-household'));

  await t(page, 'tab-recipes').click();
  await t(page, 'select-tomato-cheddar-bagel-melts').click();
  await t(page, 'add-recipe-tomato-cheddar-bagel-melts').click();
  await shoot(page, name('3-recipes'));

  await t(page, 'tab-shop').click();
  await t(page, 'budget-input').fill('40');
  await t(page, 'budget-save').click();
  await shoot(page, name('4-over-budget'));

  await t(page, 'budget-input').fill('10');
  await t(page, 'budget-save').click();
  await t(page, 'clear-list').click();
  await t(page, 'add-granola').click();
  await t(page, 'add-granola').click();
  await shoot(page, name('5-budget-reached'));

  await t(page, 'search-input').fill('rice');
  await shoot(page, name('6-search'));
});
