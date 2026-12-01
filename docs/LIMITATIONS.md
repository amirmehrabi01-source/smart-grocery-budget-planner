# Known limitations

## Not implemented / out of scope
- No backend, accounts, payments, live pricing or live product images (by design).
- No free-text allergies: only the nine listed allergens can be declared. Someone allergic to something else gets no filtering for it.
- Recipe selection retention is browser-local (`localStorage`): per browser, not synced, cleared if the user clears site data.
- Lower-cost alternatives only exist inside small interchangeable groups (protein, bread, starch, fruit, vegetables). Many products have no suggestion.
- Packed lunches are a count only; they do not change recipe servings or the list automatically.
- Food groups use a simple five-group model (vegetables, fruit, grains, protein, dairy), not an official food guide.

## Behaviours worth knowing
- **Allergen and diet information is mock data derived from fictional ingredient lists. It is not a guarantee of safety, and calories are estimates, not nutritional advice.** The app says so on the household and recipe screens.
- Appliance filtering is "all required appliances must be available". A recipe needing oven and stovetop is hidden if only the oven is selected. Selecting no appliances disables the filter.
- Recipe cost is rounded up to whole packs, so it can look high for small servings (for example a whole bottle of olive oil for one tablespoon). Packs shared between selected recipes are combined before rounding.
- Reducing the family-size number removes the last profiles' data (the field says so; there is no undo).
- Removing a product by hand that came from a recipe is respected (it is not re-added), but the recipe still shows "ingredients in list". Use "Remove from list" then "Add ingredients to list" to refresh it.
- An invalid value typed in a numeric field stays visible with an error until corrected; the app keeps using the last valid value.
- Budget is capped at $10,000.00; quantity at 99 per item; servings at 24.
- Two catalog prices are round numbers so the QA cases in the brief can be run literally (see `TECHNICAL_APPROACH.md`, assumption 10).
- Emoji stand in for product and recipe photos.
- The visual style (plum header, green actions) is a design choice: the brief's "Look and feel for the UX" section gives no direction and there is no style guide or Figma file. No external brand assets are used.
- Header search matches product name, category and pack size only. There is no fuzzy matching or spelling correction, and it does not search recipes.

## Test coverage gaps
- Chromium only (desktop and Pixel 7 emulation). No Safari/Firefox, no real devices.
- No automated accessibility audit (axe) and no screen-reader walkthrough; only semantics applied by hand (labels, `role="alert"`, `aria-pressed`, `aria-live`, tab roles). Keyboard-only use was not exhaustively tested.
- Tab panels are kept mounted and hidden, so hidden-field draft text persists while switching tabs. Not user tested.
- The visual design has not been reviewed by a designer.
