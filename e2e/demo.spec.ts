import { test, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Not part of the regular suite. Records a scripted product demo video:
 *   DEMO=1 npx playwright test e2e/demo.spec.ts --project=desktop
 * Raw output: test-results/demo/demo-raw.webm. Then convert to mp4 with ffmpeg:
 *   ffmpeg -i test-results/demo/demo-raw.webm -vf fps=30 -c:v libx264 -crf 23 -pix_fmt yuv420p -movflags +faststart docs/demo/smart-grocery-budget-planner-demo.mp4
 * Uses the installed Google Chrome (channel 'chrome') so no extra browser download is needed.
 */
test.skip(!process.env.DEMO, 'demo video is generated on demand');

const SIZE = { width: 1280, height: 800 };
const RAW_DIR = 'test-results/demo';

test.use({ channel: 'chrome', viewport: SIZE, video: { mode: 'on', size: SIZE } });
test.setTimeout(300_000);

const t = (page: Page, id: string) => page.getByTestId(id);
const hold = (page: Page, ms: number) => page.waitForTimeout(ms);

/** Visual helpers injected into the page only for the recording: a visible cursor, click ripples and captions. */
function demoOverlay() {
  const style = document.createElement('style');
  style.textContent = `
    #demo-cursor{position:fixed;left:0;top:0;width:22px;height:22px;margin:-4px 0 0 -4px;border-radius:50%;
      background:rgba(255,255,255,.95);border:2px solid #111;box-shadow:0 0 0 1px rgba(0,0,0,.25);
      z-index:2147483647;pointer-events:none}
    .demo-ripple{position:fixed;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;
      background:rgba(25,118,210,.35);border:2px solid rgba(25,118,210,.9);z-index:2147483646;
      pointer-events:none;animation:demo-ripple .6s ease-out forwards}
    @keyframes demo-ripple{from{transform:scale(.4);opacity:1}to{transform:scale(1.6);opacity:0}}
    #demo-caption{position:fixed;left:50%;bottom:28px;transform:translate(-50%,12px);max-width:min(940px,90vw);
      padding:14px 24px;border-radius:12px;background:rgba(17,24,39,.92);color:#fff;
      font:600 21px/1.35 system-ui,-apple-system,"Segoe UI",sans-serif;text-align:center;
      box-shadow:0 10px 30px rgba(0,0,0,.35);opacity:0;transition:opacity .35s ease,transform .35s ease;
      z-index:2147483645;pointer-events:none}
    #demo-caption.show{opacity:1;transform:translate(-50%,0)}
  `;
  const mount = () => {
    document.head.appendChild(style);
    const cursor = document.createElement('div');
    cursor.id = 'demo-cursor';
    cursor.style.transform = 'translate(640px, 400px)';
    const caption = document.createElement('div');
    caption.id = 'demo-caption';
    document.body.append(cursor, caption);
    document.addEventListener(
      'mousemove',
      (e) => {
        cursor.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      },
      true,
    );
    document.addEventListener(
      'mousedown',
      (e) => {
        const ripple = document.createElement('div');
        ripple.className = 'demo-ripple';
        ripple.style.left = `${e.clientX}px`;
        ripple.style.top = `${e.clientY}px`;
        document.body.append(ripple);
        setTimeout(() => ripple.remove(), 700);
      },
      true,
    );
    (window as unknown as { __demoCaption: (text: string) => void }).__demoCaption = (text: string) => {
      caption.textContent = text;
      caption.classList.toggle('show', text.length > 0);
    };
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
}

async function caption(page: Page, text: string) {
  await page.evaluate((value: string) => {
    (window as unknown as { __demoCaption?: (v: string) => void }).__demoCaption?.(value);
  }, text);
}

/** Glide the (demo) cursor smoothly onto the element, then click it. */
async function click(page: Page, locator: Locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box) throw new Error('Demo: element is not visible');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 28 });
  await hold(page, 120);
  await locator.click();
}

async function typeInto(page: Page, locator: Locator, value: string) {
  await click(page, locator);
  await locator.fill('');
  await locator.pressSequentially(value, { delay: 140 });
}

/** The header is not pinned, so scroll back up smoothly (as a person would) before using it. */
async function toTop(page: Page) {
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  await hold(page, 900);
}

async function scrollDown(page: Page, pixels: number) {
  for (let i = 0; i < 4; i++) {
    await page.mouse.wheel(0, pixels / 4);
    await hold(page, 90);
  }
  await hold(page, 500);
}

test('product demo video', async ({ page }) => {
  await page.addInitScript(demoOverlay);
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await hold(page, 900);

  await caption(page, 'Smart Grocery Budget Planner: plan your week and stay on budget.');
  await hold(page, 3200);

  // 1. Budget
  await caption(page, '1. Set a weekly budget. It is saved in your browser.');
  await typeInto(page, t(page, 'budget-input'), '100');
  await click(page, t(page, 'budget-save'));
  await hold(page, 1400);

  // 2. Search, filter and build a basket
  await caption(page, '2. Search the catalog from the header, or filter by category.');
  await typeInto(page, t(page, 'search-input'), 'milk');
  await hold(page, 700);
  await scrollDown(page, 360);
  await click(page, t(page, 'add-milk'));
  await hold(page, 450);
  await click(page, t(page, 'add-milk'));
  await hold(page, 900);
  await click(page, t(page, 'clear-search'));
  await hold(page, 600);
  await click(page, t(page, 'filter-Bakery'));
  await hold(page, 900);
  await click(page, t(page, 'filter-All'));
  await hold(page, 500);
  for (const id of ['eggs', 'chicken', 'salmon', 'bread']) {
    await click(page, t(page, `add-${id}`));
    await hold(page, 450);
  }
  await caption(page, 'Totals, the remaining balance, the progress bar and the cart update as you go.');
  await hold(page, 2600);

  // 3. Alerts
  await caption(page, '3. Go over budget and the app tells you straight away.');
  await typeInto(page, t(page, 'budget-input'), '40');
  await click(page, t(page, 'budget-save'));
  await hold(page, 2600);
  await caption(page, 'Raise the budget and the warning clears.');
  await typeInto(page, t(page, 'budget-input'), '60');
  await click(page, t(page, 'budget-save'));
  await hold(page, 1800);

  // 4. Cheaper swaps (computed for the default household, before the sample household is loaded)
  await caption(page, '4. Shopping list with cheaper swaps that respect allergies and diets.');
  await click(page, t(page, 'swap-btn-salmon'));
  await hold(page, 2400);

  // 5. Household profile
  await caption(page, '5. Describe your household: members, allergies, diets, appliances and time.');
  await toTop(page);
  await click(page, t(page, 'tab-household'));
  await hold(page, 900);
  await click(page, t(page, 'load-sample'));
  await hold(page, 1600);
  await scrollDown(page, 420);
  await hold(page, 900);
  await scrollDown(page, 420);
  await hold(page, 900);

  // 6. Recipes filtered by the household
  await caption(page, '6. Recipes are filtered to your household. Allergies and restrictions always apply.');
  await toTop(page);
  await click(page, t(page, 'tab-recipes'));
  await hold(page, 2000);
  await caption(page, '7. Select recipes, set servings and add every ingredient to your list in one click.');
  const recipe = 'tomato-cheddar-bagel-melts';
  await click(page, t(page, `select-${recipe}`));
  await hold(page, 800);
  await click(page, t(page, `serv-inc-${recipe}`));
  await hold(page, 700);
  await click(page, t(page, `add-recipe-${recipe}`));
  await hold(page, 1800);

  const hidden = t(page, 'hidden-recipes');
  if ((await hidden.count()) > 0) {
    await caption(page, '8. Hidden recipes always show why they were excluded.');
    await click(page, hidden.locator('summary'));
    await hold(page, 2600);
  }

  // 9. Shopping list and persistence
  await toTop(page);
  await click(page, t(page, 'tab-shop'));
  await hold(page, 1200);
  await page.reload();
  await hold(page, 1200);
  await caption(page, '9. Everything is saved in your browser. Reload and nothing is lost.');
  await hold(page, 2600);

  await toTop(page);
  await caption(page, 'Prototype with fictional products and mock CAD prices.');
  await hold(page, 3200);

  await page.close();
  const src = await page.video()?.path();
  if (!src) throw new Error('Demo: no video was recorded');
  fs.mkdirSync(RAW_DIR, { recursive: true });
  fs.copyFileSync(src, path.join(RAW_DIR, 'demo-raw.webm'));
});
