# Technical approach

This document summarises the design and how it answers the product brief (requirement IDs FR-01 to FR-27 and the QA cases in its Sections 5 and 8). Test evidence is in [`TEST_RESULTS.md`](TEST_RESULTS.md), known gaps in [`LIMITATIONS.md`](LIMITATIONS.md) and the record of AI use in [`AI_REVIEW_LOG.md`](AI_REVIEW_LOG.md).

## 1. Scope and constraints
A single-page, frontend-only web app that lets a shopper set a weekly budget, build a grocery list from a fictional catalog or from recipes, and see an accurate total, the remaining balance and distinct alerts when the budget is reached or exceeded. A household profile (members, allergies, restrictions, preferences, appliances) filters a mock recipe catalog.

Constraints from the brief: no backend, authentication, payments, external APIs or real customer data; Canadian-dollar pricing; core journey first, household and recipes after; do not present allergy or nutrition data as reliable.

## 2. Requirements to design

| Requirement | Priority | Design | Where | Verified by |
|---|---|---|---|---|
| FR-01 set/edit budget | MUST | Budget parsed from text into integer cents; invalid input is rejected with a message and the previous value is kept | `lib/validation.ts`, `BudgetSummary` | `lib.test.ts`, `App.test.tsx`, `budget.spec.ts` |
| FR-02 browse catalog | MUST | 20 mock products across categories, mock CAD prices | `data/products.ts`, `ProductCatalog` | `App.test.tsx`, `budget.spec.ts` |
| FR-03 add/remove | MUST | Reducer actions `ADD_ITEM` / `REMOVE_ITEM`; adding is never blocked when over budget | `state/reducer.ts`, `ShoppingList` | `App.test.tsx`, `budget.spec.ts` |
| FR-04 total | MUST | Sum of integer cents; the total works with or without a budget | `lib/budget.ts` | `lib.test.ts`, `App.test.tsx` |
| FR-06 quantities | SHOULD | Stepper clamped to 1 to 99 | `lib/validation.ts` | `lib.test.ts`, `App.test.tsx` |
| FR-07 category filter | SHOULD | Filter chips on the catalog; header search combines with them | `ProductCatalog`, `lib/search.ts` | `App.test.tsx`, `search.test.ts` |
| FR-08 cheaper alternative | COULD | Same group, strictly cheaper, still fits the household's allergies and restrictions | `lib/alternatives.ts` | `household-recipes.test.ts` |
| FR-09 save locally | COULD | State persisted to `localStorage` and sanitised on load | `state/store.tsx` | `App.test.tsx`, `planner.spec.ts` |
| FR-10 to FR-20 household | MUST / SHOULD | Household panel: size, per-member age, allergies, restrictions, likes/dislikes, meals per day, packed lunches; appliances, complexity, time, food groups | `lib/household.ts`, `HouseholdPanel` | `household-recipes.test.ts`, `HouseholdRecipes.test.tsx`, `planner.spec.ts` |
| FR-21, FR-22 recipes and calories | MUST | 19 mock recipes; each has calories per serving | `data/recipes.ts`, `RecipesPanel` | `household-recipes.test.ts` |
| FR-23 allergy/restriction filter | MUST | Always-on filter driven by ingredient data | `lib/recipes.ts` | `household-recipes.test.ts`, `HouseholdRecipes.test.tsx` |
| FR-24 preference filters | SHOULD | Appliances, complexity, time, food groups, dislikes; likes rank first | `lib/recipes.ts` | `household-recipes.test.ts` |
| FR-25, FR-26 recipe to list, servings | MUST / SHOULD | Pack-based sync (section 5) | `state/reducer.ts`, `lib/recipes.ts` | `household-recipes.test.ts`, `planner.spec.ts` |
| FR-27 remaining budget and warning | MUST | One derived budget status drives every indicator (section 4) | `lib/budget.ts`, `AlertBanner` | `HouseholdRecipes.test.tsx`, `budget.spec.ts` |

The brief numbers requirements twice: the acceptance criteria in Section 2 (FR-10 to FR-27) and the business-requirements table in Section 7 (FR-10 to FR-18). The numbers collide, so this project uses the Section 2 IDs and maps Section 7 onto them:

| Section 7 ID | Meaning | Section 2 IDs |
|---|---|---|
| FR-10 | Household size and ages | FR-10, FR-11 |
| FR-11 | Dietary profile | FR-12, FR-13, FR-14 |
| FR-12 | Meal frequency | FR-15 |
| FR-13 | Packed lunches | FR-16 |
| FR-14 | Appliances | FR-17 |
| FR-15 | Complexity and time | FR-18, FR-19 |
| FR-16 | Food groups | FR-20 |
| FR-17 | Recipe selection, calories | FR-21 to FR-26 |
| FR-18 | Budget alerts | FR-27 (and FR-01, FR-04) |

All MUST, SHOULD and COULD items are implemented. FR-05 does not exist in the brief.

## 3. Architecture
Vite + React 19 + TypeScript, plain CSS. No external fonts, images or CDNs.

```
src/
  lib/         pure logic, no React: budget, money, validation, household, recipes, alternatives, search
  data/        mock products and recipes
  state/       one reducer + context, persisted to localStorage
  components/  presentational UI: BudgetSummary, ProductCatalog, ShoppingList, HouseholdPanel, RecipesPanel, ...
  App.tsx      layout, tabs, header search
e2e/           Playwright specs (plus on-demand screenshot and demo recorders)
```

```
UI event → dispatch(action) → reducer → State → derived values (total, status, filters) → UI
                                         └→ localStorage (sgbp.v1)
```

Decisions that shape the code:
- **Integer cents everywhere.** `formatCAD()` is the only place cents become dollars. Budget text is parsed without `parseFloat`, so values such as 19.99 or 1.15 are exact. Recipe quantities use integer thousandths of a pack for the same reason.
- **Pure logic in `lib/`.** All rules are plain functions, so they are unit tested directly without rendering.
- **Defensive persistence.** Loaded data is validated piece by piece (type checks, clamps, id checks); anything malformed falls back to defaults. A save with only a budget and items still loads.
- **Everything derived.** A recipe's allergens and dietary tags (vegan, vegetarian, pescatarian, gluten-free, dairy-free) are computed from the mock ingredient data on each product, so labels cannot drift from ingredients.
- **Numeric inputs apply on blur or Enter.** Text is validated live and an error is shown, but only a valid value reaches the state, so a partial entry such as the "2" in "2.5" is never saved.

## 4. Budget status
`none | under | reached (total === budget) | over (total > budget)`, computed on integer cents so "exactly 100%" is reliable. The same status feeds the summary, progress bar, alert banner and mobile bar, for products and recipe ingredients alike. Each state has its own wording and icon, so colour is never the only signal.

## 5. Recipe to shopping-list model (FR-25, FR-26)
Each recipe ingredient points at a catalog product and gives the fraction of one pack used at 4 servings. The list stores whole packs.
1. Selecting a recipe does not touch the list. "Add ingredients to list" marks it `inList`.
2. `syncRecipes` computes the packs needed by **all** `inList` recipes together (summed before rounding up, so olive oil shared by two recipes is bought once). It changes the list only by the difference from what recipes contributed before (`recipeQty`).
3. Result: adding twice never double-counts; changing servings re-scales; removing a recipe takes out only its packs; hand-added items are kept; a product the user removed by hand is not silently re-added.

## 6. Recipe filtering (FR-23, FR-24)
| Input | Rule |
|---|---|
| Allergies (any member) | Hide recipes whose ingredients contain or may contain the allergen. Always on. |
| Restrictions (any member) | Hide recipes that do not satisfy every declared restriction. Always on. |
| Dislikes | Hide recipes whose name, ingredients or food groups match (plural-tolerant). Can be toggled off. |
| Appliances | If any are selected, a recipe needs all of its appliances to be among them. No-cook recipes always pass. None selected means no filtering. |
| Complexity | Upper bound (Easy < Intermediate < Advanced). |
| Time | Prep plus cook minutes at or under the limit. Empty means no limit. |
| Food groups | Recipe must include every selected group. |
| Likes | Never hide; matching recipes are ranked first and badged. |
| Packed-lunch only | Optional toggle. |

A recipe is cooked for everyone, so one member's allergy or restriction applies to the whole household.

## 7. User interface
- **Layout:** plum header with logo, product search and a cart pill (item count and total); tabs for Shop groceries, Meal planner and Household; a green intro band with the budget panel overlapping it. On desktop the budget panel is pinned while scrolling (window at least 900px wide and 780px tall) with the shopping list beside the content. On small screens a compact bar mirrors the totals.
- **Colour roles:** green for actions, plum for navigation, tags and badges, amber for "budget reached", red only for "over budget" and errors, amber outline for the focus ring. Every text and background pair meets WCAG AA (4.5:1); the lowest is white on the green band at 4.53:1, used for large text only.
- **Components:** pill buttons and chips, product tiles with an in-cart quantity stepper, cards in the list flagged "In list".
- **Search:** the header search filters the 20 products by name, category or pack size; every word must match. It works from any tab and returns to Shop groceries.
- **Accessibility:** skip link, labelled inputs, `role="alert"` and `aria-live` for status changes, `aria-pressed` on toggles, tab roles, visible focus.
- **Responsive:** verified on a desktop viewport and Pixel 7 emulation with no horizontal overflow on any tab.

## 8. Testing strategy
| Layer | Tool | Purpose |
|---|---|---|
| Unit | Vitest | Pure rules: money, validation, budget status, household sanitising, recipe filters, pack maths, alternatives, search |
| Component | Vitest + Testing Library | Journeys in the rendered app: budget, list, household input, recipe selection, alerts, persistence |
| End-to-end | Playwright (desktop and Pixel 7) | Core journey, QA cases from the brief, reload persistence, layout, computed colours |
| On demand | Playwright | `e2e/screenshots.spec.ts` regenerates `docs/screenshots`; `e2e/demo.spec.ts` records the demo video |

Every QA row in the brief's Sections 5 and 8 has an automated test. Results and counts are in `TEST_RESULTS.md`; nothing is reported as passing unless it was executed.

## 9. Assumptions
1. FR-05 is absent from the brief (numbering gap); nothing was implemented for it.
2. The alert criterion appears twice (core scope and FR-18/FR-27); it is implemented once.
3. Valid budget: more than $0.00, up to $10,000.00, at most 2 decimals. `$` and thousands separators are tolerated. Zero is rejected.
4. No budget is preset; the app prompts the user to set one. The total still works without a budget.
5. Ranges: quantity 1 to 99, servings 1 to 24, family size 1 to 12, age 0 to 120, meals per day 1 to 6, packed lunches 0 to 7 per week, time limit 5 to 480 minutes.
6. Meals per day and packed lunches are captured per member (the brief says "per person"). The household panel shows weekly totals.
7. Default recipe servings equal the household size.
8. Allergies are chosen from a fixed list of nine, not free text, so they can be matched reliably.
9. Mock calories and allergen data are illustrative; the UI says so on the recipe and household screens.
10. Two mock prices are round on purpose (Honey Oat Granola Bars $5.00, Sunny Bananas $1.00). Every other price ends in .49 or .99, which would make the brief's QA cases ("$5 product", "$10 of groceries", "add $1 more") impossible to run literally.
11. Lower-cost alternatives are limited to small interchangeable groups: protein, bread, starch, fruit, vegetables.
12. A recipe's pack count is rounded up to whole packs, so its cost is what would be paid at the till, not a pro-rata share.
13. The brief gives no visual direction for the "Look and feel" section, so the style (plum, green, pill shapes) is a design choice using no external brand assets.

## 10. Out of scope and next steps
Limitations are listed in `LIMITATIONS.md`. Not implemented: backend, accounts, payments, live pricing, real product images, free-text allergens, offline use. A progressive web app (installable, offline shell) is a possible next step; it needs a service worker and a web app manifest and no other architectural change.
