# AI use and review log

The brief asks for evidence of AI use and of human review of AI output. This log records what AI contributed in each discipline and what was checked. **The "Human review" column is for the reviewer to complete; nothing here has been signed off by a person.**

| Discipline | AI contribution | What was checked or changed | Human review |
|---|---|---|---|
| Product | Analysed the brief and listed gaps: no FR-05; the alert requirement stated twice; **two conflicting FR-10 to FR-18 numbering schemes** (Section 2 vs Section 7); no defined link between recipes and the list; per-person vs household-wide meal counts; allergy-safety risk; an empty "Look and feel" section. Proposed a decision for each. | Decisions and a Section 7 to Section 2 traceability table are in `TECHNICAL_APPROACH.md`. Allergy filters are always on, "may contain" is treated as unsafe, and the UI states that suitability is not guaranteed. | _pending_ |
| Product / UX | Proposed the visual system (plum header and tabs, green intro band, green actions, header search, cart pill) and wrote a plan before implementing. | WCAG contrast computed for every colour pair (lowest 4.53:1, large text only). Red is reserved for over-budget and errors so it never competes with the green buttons. Behaviour and test IDs were left unchanged by the visual work. Desktop and phone screenshots reviewed. | _pending_ |
| Development | Built the budget core, catalog, list, household panel, 19-recipe catalog, filters, servings scaling, recipe-to-list sync and lower-cost swaps, using pure functions plus a reducer. Allergen and diet tags are derived from ingredient data rather than written by hand. | Typecheck and build run. Design choices reviewed: shared-pack rounding so olive oil is not bought twice; idempotent recipe sync instead of "add again adds again"; the reducer re-validates household input rather than trusting the UI; numeric inputs apply on blur after a test exposed a partial-input bug. | _pending_ |
| QA | Wrote the unit, component and end-to-end tests covering every QA row in Sections 5 and 8 of the brief, filter combinations, boundary values, persistence, layout and computed colours. | All tests were executed; counts and results are in `TEST_RESULTS.md`. Review found that the brief's QA cases were not literally runnable with the original prices, and a layout test that initially passed against broken CSS until a deliberate mutation check showed it measured the wrong edge. | _pending_ |

## Items for a human reviewer
- Are the "budget reached" and "over budget" alerts clearly distinct in wording and colour? See `docs/screenshots/*-4-over-budget.png` and `*-5-budget-reached.png`.
- Is the visual style acceptable to stakeholders? It is a design interpretation, not an official style guide.
- Are the mock prices and recipe data plausible for a demo? Two prices are round on purpose so the brief's QA cases can run literally.
- Is "any member's allergy applies to the whole household" the intended rule, or should recipes be per member?
- Is the wording of the allergen and diet labels acceptable for a prototype? Consider legal review before showing anything like this to real customers.
- Spot-check the edge cases in `TEST_RESULTS.md` by hand in a browser, including keyboard-only use.
