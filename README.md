# Smart Grocery Budget Planner

A frontend-only web app that helps a shopper plan a weekly grocery budget, build a shopping list from products or recipes, and stay within budget. All products, recipes, calories and prices (CAD) are fictional; there is no backend, authentication, payment or real customer data.

React 19, TypeScript, Vite and plain CSS. Tested with Vitest, Testing Library and Playwright.

**Live app:** https://amirmehrabi01-source.github.io/smart-grocery-budget-planner/ (works in desktop and mobile browsers; saved data stays in each browser)

![Desktop view](docs/screenshots/desktop-1-products.png)

## Features
- **Budget:** set and edit a weekly budget; the estimated total, remaining balance and a progress bar update live. Distinct alerts at exactly 100% ("budget reached") and above ("over budget"). Invalid budgets are rejected with a message.
- **Shop groceries:** 20 products, header search, category filters, add/remove, quantity steppers, and lower-cost swap suggestions that respect the household's allergies and restrictions.
- **Household:** family size, each member's age, allergies, dietary restrictions, likes and dislikes, meals per day and packed lunches; appliances, recipe complexity, time limit and preferred food groups. A fictional sample household is included.
- **Meal planner:** 19 mock recipes with calories per serving, difficulty, time, appliances, food groups and derived dietary and allergen labels. Recipes are filtered by the household profile (allergies and restrictions always on). Select recipes, set servings and add their ingredients to the shopping list.
- **Persistence:** everything is saved in the browser (`localStorage`).
- **Responsive:** desktop and mobile layouts; the budget panel stays pinned on desktop.

Allergen and nutrition data is mock data and is **not** a safety guarantee.

## Run
Requires Node 22.22.2 or newer (see `engines` in `package.json`).

```bash
npm install
npm run dev            # http://localhost:5173
npm run build          # type check and production build
```

## Test
```bash
npm run typecheck
npm test                          # unit and component tests (Vitest)
npx playwright install chromium   # first time only
npm run test:e2e                  # end-to-end, desktop and mobile (Playwright)
```

Optional: regenerate the screenshots with `SCREENSHOTS=1 npx playwright test e2e/screenshots.spec.ts`, or re-record the demo video with `DEMO=1 npx playwright test e2e/demo.spec.ts --project=desktop` (the header of that file has the mp4 conversion command).

## Project layout
```
src/lib/         pure logic: budget, money, validation, household, recipes, alternatives, search
src/data/        mock products and recipes
src/state/       reducer and context, persisted to localStorage
src/components/  UI components
e2e/             Playwright specs
docs/            documentation, screenshots and demo video
```

## Documentation
| Document | Contents |
|---|---|
| [`docs/TECHNICAL_APPROACH.md`](docs/TECHNICAL_APPROACH.md) | Design summary, requirement-to-design mapping, architecture, assumptions |
| [`docs/TEST_RESULTS.md`](docs/TEST_RESULTS.md) | Executed test results, QA cases, edge cases, defects found |
| [`docs/LIMITATIONS.md`](docs/LIMITATIONS.md) | Known limitations and coverage gaps |
| [`docs/AI_REVIEW_LOG.md`](docs/AI_REVIEW_LOG.md) | Where AI was used, what was checked, and items for human review |
| [`docs/demo/smart-grocery-budget-planner-demo.mp4`](docs/demo/smart-grocery-budget-planner-demo.mp4) | Short product demo video |

## Status
All MUST, SHOULD and COULD requirements (FR-01 to FR-27) are implemented.
