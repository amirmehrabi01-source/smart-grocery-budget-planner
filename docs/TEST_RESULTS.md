# Test results

Run date: 2026-12-01 · Node 26.0.0 · Vitest 5.1.2 · Playwright 1.65.1 (Chromium headless shell, desktop + Pixel 7 emulation)

All results below come from commands actually executed on this code base (final run after the last code change).

| Check | Command | Result |
|---|---|---|
| Type check | `npm run typecheck` | Pass (no errors) |
| Unit + component tests | `npm test` | **153 / 153 passed** (5 files: `lib.test.ts` 32, `household-recipes.test.ts` 66, `search.test.ts` 5, `App.test.tsx` 25, `HouseholdRecipes.test.tsx` 25) |
| End-to-end (desktop + mobile) | `npm run test:e2e` | **41 passed, 5 skipped by design** (21 specs × 2 projects = 42: `budget.spec.ts` 9, `planner.spec.ts` 12). One skip is the pinned-panel layout check, which only applies on desktop; the other four are the on-demand screenshot and demo specs (2 projects each), which run only with `SCREENSHOTS=1` / `DEMO=1`. |
| Production build | `npm run build` | Pass |

`e2e/screenshots.spec.ts` only runs with `SCREENSHOTS=1` and produced the images in `docs/screenshots/`. It asserts nothing.

## Minimum QA cases (brief, Section 5)

| Test | Expected | Automated by | Status |
|---|---|---|---|
| Set $100 budget; add $5 product | $5 total; $95 remaining | `App.test.tsx` QA-1; `budget.spec.ts` (eggs $4.99 → $95.01) and `planner.spec.ts` (granola bars at exactly $5.00) | Pass |
| Remove $5 product | $0 total; $100 remaining | `App.test.tsx` QA-2; e2e | Pass |
| Change $5 product quantity to 3 | $15 total; $85 remaining | `App.test.tsx` QA-3; e2e (eggs ×3 = $14.97 → $85.03) | Pass |
| Set $10 budget; add $15 groceries | Warning; $5 over budget | `App.test.tsx` QA-4; e2e (salmon $14.99 → "Over budget by $4.99") | Pass |
| Enter negative or invalid budget | Rejected; validation message | `lib.test.ts` (17 invalid inputs); `App.test.tsx` QA-5; e2e | Pass |

Note: two mock prices are round numbers so the Section 8 cases run literally (see `TECHNICAL_APPROACH.md`, assumption 10).

## Additional QA cases (brief, Section 8: household and meal planning)

| Test | Expected | Automated by | Status |
|---|---|---|---|
| Enter 3 members with different ages and dietary preferences | Three editable profiles; values retained | `HouseholdRecipes.test.tsx` "3 members…retained"; `planner.spec.ts` (also after page reload) | Pass |
| Enter meals and packed lunches; select appliances, food groups, difficulty and time | Valid inputs retained; invalid negative counts rejected | `HouseholdRecipes.test.tsx` (11 invalid cases: -3, 2.5, abc, 121, -1, 0, 9, -2, 8, -5, 3; each shows an error and the saved value is unchanged); `planner.spec.ts` (negative on 5 fields, reload keeps the valid values) | Pass |
| Browse recipes with a declared allergy and time limit | Matching recipes respect filters; calories per serving displayed; selection works | `HouseholdRecipes.test.tsx` (milk allergy + 30 min); `household-recipes.test.ts` (peanut/milk/fish allergy, time boundary); `planner.spec.ts` (selection survives reload) | Pass |
| Set $10 budget and add $10 of groceries | Budget reached alert; $0 remaining | `HouseholdRecipes.test.tsx`; `planner.spec.ts` (2 × $5.00 granola) | Pass |
| Add $1 more, then remove it | Over-budget alert at $11; reached alert at $10 | `HouseholdRecipes.test.tsx`; `planner.spec.ts` ($1.00 bananas added then removed) | Pass |

## Requirement-level checks

| Requirement | What was verified | Status |
|---|---|---|
| FR-10/11 household size, ages | Count 1 to 12 (0, -1, 13, "two" rejected); age 0 to 120 (-3, 2.5, abc, 121 rejected); reducing the count trims profiles; editing one member leaves the others unchanged | Pass |
| FR-12/13/14 allergies, restrictions, likes/dislikes | Multi-select chips retained; likes/dislikes reject blanks and duplicates, can be removed | Pass |
| FR-15/16 meals, packed lunches | 1 to 6 meals, 0 to 7 lunches; weekly totals shown (e.g. 3 members × 3 meals × 7 = 63, 15 lunches) | Pass |
| FR-17/18/19/20 appliances, complexity, time, food groups | Retained after reload; used by recipe filters | Pass |
| FR-21/22 recipe catalog and calories | 19 recipes; every recipe has calories per serving and only catalog ingredients (unit test over all recipes) | Pass |
| FR-23 allergy/restriction filter | Contains and "may contain" both hide; any member's allergy applies to all; vegan, vegetarian, pescatarian, gluten-free, dairy-free; filters cannot be turned off | Pass |
| FR-24 preference filters | Appliances (incl. no-cook always allowed), complexity as upper bound, inclusive time limit, food groups (all required), dislikes (plural-tolerant), likes rank without hiding | Pass |
| FR-25/26 recipe → list, servings | Ingredients added with correct packs and total; idempotent; servings 1 → 8 re-scales chicken 1 → 2 packs and total $38.46 → $51.45; deselect keeps manual items; two recipes share oil/rice without over-buying | Pass |
| FR-27 remaining budget and warning | Recipe pushing total over a $20 budget shows "Over budget by $18.46" | Pass |
| FR-08 lower-cost alternatives | Cheapest cheaper same-group item with correct savings × quantity; none when already cheapest; never suggests items that break allergies or restrictions; swap merges lines | Pass |
| FR-09 save locally | Budget, list, household and selected recipes survive reload; saves holding only a budget and items still load; corrupted household data falls back safely | Pass |
| Look and feel | Primary buttons are green `rgb(0, 122, 86)` with white text and pill radius; header is plum `rgb(82, 16, 67)`; intro band is green `rgb(0, 135, 95)`; active tab has a white underline (computed styles asserted in Chromium) | Pass |
| Budget alert colours | "Reached" is amber `rgb(232, 161, 58)` outline; "over" is solid red `rgb(196, 0, 0)`; neither uses the green of buttons | Pass |
| Header search and cart pill | Search narrows the catalog from any tab (and returns to Shop groceries); every word must match name, category or pack size; combines with the category filter; empty result shows a message; the cart pill mirrors item count and total | Pass |
| Layout | No horizontal overflow on any tab (desktop + Pixel 7); budget numbers visible; summary controls stay inside their card; on desktop the shopping list never overlaps the pinned budget panel | Pass |

## Edge cases exercised
- Exactly $10.00 total → "reached" (not "over"); +$1.00 → over by $1.00; remove → reached again.
- Invalid numeric text is never applied: "2.5" does not leave an age of 2 behind (see defect 1 below).
- Corrupted or out-of-range saved household values are dropped, not trusted.
- Same recipe cannot be selected twice; unknown recipe id ignored; servings clamped to 1 to 24.
- Manual removal of a recipe-supplied product is not undone by later servings changes.
- No-match state (vegan + wheat/egg allergies + protein group) shows a friendly empty state and an explanation of why recipes are hidden.

## Not tested
- Safari/Firefox, real devices.
- Automated accessibility audit (axe); screen-reader walkthrough; exhaustive keyboard-only run.
- Review of the visual design by a designer.
- Allergy safety in any real-world sense. The data is fictional; the app says so.

## Defects found by testing and fixed
1. **Numeric input applied too early.** Applying numeric fields on every keystroke left an age of 2 saved while the field showed an error for "2.5". Fix: numeric fields apply only on blur or Enter. Covered by the invalid-input cases in `HouseholdRecipes.test.tsx`.
2. **QA cases not literally runnable.** With every price ending in .49 or .99, the brief's "$5 product", "$10 of groceries" and "add $1 more" cases cannot be built. Fix: two round mock prices (assumption 10 in `TECHNICAL_APPROACH.md`).
3. **Clipped content on small screens.** The "Update budget" button and the third stat tile pushed into the card padding on a phone; card steppers overflowed narrow desktop cards. Fix: grid `minmax(0, 1fr)`, smaller card steppers. The layout test was checked by temporarily restoring the broken CSS and confirming it fails on mobile, then restoring the fix.
