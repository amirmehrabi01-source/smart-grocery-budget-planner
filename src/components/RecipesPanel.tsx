import { useMemo, useState } from 'react';
import { getProduct } from '../data/products';
import { getRecipe, RECIPES, type Recipe } from '../data/recipes';
import { formatCAD } from '../lib/money';
import {
  defaultFilters,
  dietTags,
  evaluateRecipe,
  MAX_SERVINGS,
  MIN_SERVINGS,
  recipeAllergens,
  recipeCostCents,
  scaleAmount,
  totalMinutes,
  type RecipeEvaluation,
  type RecipeFilters,
} from '../lib/recipes';
import type { Household } from '../lib/household';
import type { SelectedRecipe } from '../state/reducer';
import { useAppDispatch, useAppState } from '../state/store';

interface Props {
  onEditHousehold: () => void;
}

export function RecipesPanel({ onEditHousehold }: Props) {
  const { household, selectedRecipes } = useAppState();
  const [filters, setFilters] = useState<RecipeFilters>(defaultFilters);

  const evaluated = useMemo(
    () => RECIPES.map((recipe) => ({ recipe, evaluation: evaluateRecipe(recipe, household, filters) })),
    [household, filters],
  );
  // Recipes matching the household's likes rank first; otherwise keep catalog order.
  const matching = evaluated
    .filter((e) => e.evaluation.matches)
    .sort((a, b) => b.evaluation.likedTerms.length - a.evaluation.likedTerms.length);
  const hidden = evaluated.filter((e) => !e.evaluation.matches);

  const defaultServings = Math.max(MIN_SERVINGS, household.members.length);
  const allergies = [...new Set(household.members.flatMap((m) => m.allergies))];
  const restrictions = [...new Set(household.members.flatMap((m) => m.restrictions))];

  return (
    <section className="panel" aria-labelledby="recipes-heading">
      <div className="panel__header">
        <div>
          <h2 id="recipes-heading">Recipes</h2>
          <p className="hint">Pick recipes that fit your household, then add their ingredients to your shopping list.</p>
        </div>
        <button type="button" className="btn btn--small" data-testid="edit-household" onClick={onEditHousehold}>
          Edit household
        </button>
      </div>

      <p className="disclaimer" data-testid="recipe-disclaimer">
        Allergen, diet and calorie details come from mock ingredient data. Calories are estimates, not medical or nutritional advice,
        and suitability is not guaranteed. Always check real product labels.
      </p>

      {selectedRecipes.length > 0 && <SelectedRecipes selected={selectedRecipes} />}

      <FilterBar filters={filters} setFilters={setFilters} household={household} allergies={allergies} restrictions={restrictions} />

      <p className="results-count" data-testid="recipe-count" aria-live="polite">
        Showing {matching.length} of {RECIPES.length} recipes
      </p>

      {matching.length === 0 ? (
        <p className="empty" data-testid="no-recipes">
          No recipes match your household profile. Try relaxing a filter above or adjusting time, appliances or food groups.
        </p>
      ) : (
        <ul className="grid grid--recipes" data-testid="recipe-grid">
          {matching.map(({ recipe, evaluation }) => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              evaluation={evaluation}
              selected={selectedRecipes.find((s) => s.recipeId === recipe.id)}
              defaultServings={defaultServings}
            />
          ))}
        </ul>
      )}

      {hidden.length > 0 && (
        <details className="hidden-recipes" data-testid="hidden-recipes">
          <summary>
            {hidden.length} hidden {hidden.length === 1 ? 'recipe' : 'recipes'}: see why
          </summary>
          <ul>
            {hidden.map(({ recipe, evaluation }) => (
              <li key={recipe.id} data-testid={`hidden-${recipe.id}`}>
                <strong>{recipe.name}</strong>: {evaluation.reasons.join('; ')}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

interface FilterBarProps {
  filters: RecipeFilters;
  setFilters: (f: RecipeFilters) => void;
  household: Household;
  allergies: string[];
  restrictions: string[];
}

function FilterBar({ filters, setFilters, household, allergies, restrictions }: FilterBarProps) {
  const toggles: { key: keyof RecipeFilters; label: string; detail: string; active: boolean }[] = [
    {
      key: 'dislikes',
      label: 'Dislikes',
      detail: household.members.some((m) => m.dislikes.length > 0) ? 'avoid disliked foods' : 'none set',
      active: household.members.some((m) => m.dislikes.length > 0),
    },
    {
      key: 'appliances',
      label: 'Appliances',
      detail: household.appliances.length > 0 ? household.appliances.join(', ').toLowerCase() : 'any',
      active: household.appliances.length > 0,
    },
    {
      key: 'difficulty',
      label: 'Complexity',
      detail: household.maxDifficulty === 'Any' ? 'any' : `up to ${household.maxDifficulty.toLowerCase()}`,
      active: household.maxDifficulty !== 'Any',
    },
    {
      key: 'time',
      label: 'Time',
      detail: household.maxMinutes === null ? 'no limit' : `${household.maxMinutes} min max`,
      active: household.maxMinutes !== null,
    },
    {
      key: 'foodGroups',
      label: 'Food groups',
      detail: household.foodGroups.length > 0 ? household.foodGroups.join(', ').toLowerCase() : 'any',
      active: household.foodGroups.length > 0,
    },
    { key: 'packedLunchOnly', label: 'Packed-lunch friendly only', detail: '', active: true },
  ];

  return (
    <div className="filter-bar" data-testid="filter-bar">
      <p className="filter-bar__locked" data-testid="safety-filters">
        <span aria-hidden="true">🔒</span> Always applied:{' '}
        <strong>{allergies.length > 0 ? `allergies (${allergies.join(', ').toLowerCase()})` : 'no allergies declared'}</strong>
        {' · '}
        <strong>{restrictions.length > 0 ? `restrictions (${restrictions.join(', ').toLowerCase()})` : 'no restrictions declared'}</strong>
      </p>
      <div className="chips" role="group" aria-label="Recipe filters from your household profile">
        {toggles.map((t) => {
          const on = filters[t.key];
          const effective = on && t.active;
          return (
            <button
              key={t.key}
              type="button"
              className={`chip${effective ? ' chip--active' : ''}`}
              aria-pressed={effective}
              disabled={!t.active}
              data-testid={`filter-toggle-${t.key}`}
              onClick={() => setFilters({ ...filters, [t.key]: !on })}
            >
              {t.label}
              {t.detail && <span className="chip__detail">: {t.detail}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function RecipeCard({
  recipe,
  evaluation,
  selected,
  defaultServings,
}: {
  recipe: Recipe;
  evaluation: RecipeEvaluation;
  selected: SelectedRecipe | undefined;
  defaultServings: number;
}) {
  const dispatch = useAppDispatch();
  const servings = selected?.servings ?? defaultServings;
  const { contains, mayContain } = recipeAllergens(recipe);

  return (
    <li className={`recipe${selected ? ' recipe--selected' : ''}`} data-testid={`recipe-${recipe.id}`}>
      <div className="recipe__tile" aria-hidden="true">{recipe.emoji}</div>
      <div className="recipe__body">
        <h3 className="recipe__name">{recipe.name}</h3>
        <p className="card__meta">{recipe.description}</p>

        <ul className="facts">
          <li data-testid={`calories-${recipe.id}`}>≈ {recipe.caloriesPerServing} kcal per serving</li>
          <li>{totalMinutes(recipe)} min</li>
          <li>{recipe.difficulty}</li>
        </ul>

        <ul className="badges" aria-label="Dietary information">
          {dietTags(recipe).map((t) => (
            <li key={t} className="badge badge--diet">{t}</li>
          ))}
          {recipe.packedLunchFriendly && <li className="badge badge--lunch">Packed-lunch friendly</li>}
          {evaluation.likedTerms.length > 0 && (
            <li className="badge badge--like" data-testid={`liked-${recipe.id}`}>Matches likes: {evaluation.likedTerms.join(', ')}</li>
          )}
        </ul>

        <p className="recipe__line" data-testid={`allergens-${recipe.id}`}>
          <strong>Contains:</strong> {contains.length > 0 ? contains.join(', ').toLowerCase() : 'no listed allergens'}
          {mayContain.length > 0 && <> · <strong>May contain:</strong> {mayContain.join(', ').toLowerCase()}</>}
        </p>
        <p className="recipe__line">
          <strong>Appliances:</strong> {recipe.appliances.length > 0 ? recipe.appliances.join(', ').toLowerCase() : 'none needed'}
          {' · '}
          <strong>Food groups:</strong> {recipe.foodGroups.join(', ').toLowerCase()}
        </p>

        <IngredientList recipe={recipe} servings={servings} scope="" />
      </div>

      <div className="recipe__footer">
        <span className="recipe__cost">
          <strong>{formatCAD(recipeCostCents(recipe, servings))}</strong>
          <span className="card__meta"> for {servings} {servings === 1 ? 'serving' : 'servings'}</span>
        </span>
        {selected ? (
          <button type="button" className="btn btn--small btn--selected" data-testid={`select-${recipe.id}`} aria-pressed="true" onClick={() => dispatch({ type: 'DESELECT_RECIPE', recipeId: recipe.id })}>
            ✓ Selected
          </button>
        ) : (
          <button type="button" className="btn btn--primary btn--small" data-testid={`select-${recipe.id}`} aria-pressed="false" aria-label={`Select ${recipe.name}`} onClick={() => dispatch({ type: 'SELECT_RECIPE', recipeId: recipe.id, servings: defaultServings })}>
            Select
          </button>
        )}
      </div>
    </li>
  );
}

function IngredientList({ recipe, servings, scope }: { recipe: Recipe; servings: number; scope: string }) {
  return (
    <details className="ingredients">
      <summary data-testid={`${scope}ingredients-toggle-${recipe.id}`}>Ingredients for {servings} {servings === 1 ? 'serving' : 'servings'}</summary>
      <ul data-testid={`${scope}ingredients-${recipe.id}`}>
        {recipe.ingredients.map((i) => (
          <li key={i.productId}>
            {scaleAmount(i.amount, i.unit, servings, recipe.baseServings)} {i.unit} {getProduct(i.productId)?.name}
          </li>
        ))}
      </ul>
    </details>
  );
}

function SelectedRecipes({ selected }: { selected: SelectedRecipe[] }) {
  const dispatch = useAppDispatch();
  return (
    <div className="selected" data-testid="selected-recipes">
      <h3>Your selected recipes ({selected.length})</h3>
      <ul>
        {selected.map((s) => {
          const recipe = getRecipe(s.recipeId);
          if (!recipe) return null;
          return (
            <li key={s.recipeId} className="selected__row" data-testid={`selected-${s.recipeId}`}>
              <span className="selected__emoji" aria-hidden="true">{recipe.emoji}</span>
              <div className="selected__info">
                <strong>{recipe.name}</strong>
                <span className="card__meta">
                  ≈ {recipe.caloriesPerServing} kcal per serving · {formatCAD(recipeCostCents(recipe, s.servings))} for {s.servings}
                </span>
                <IngredientList recipe={recipe} servings={s.servings} scope="selected-" />
              </div>
              <div className="stepper" role="group" aria-label={`Servings for ${recipe.name}`}>
                <button type="button" className="stepper__btn" aria-label={`Fewer servings of ${recipe.name}`} data-testid={`serv-dec-${s.recipeId}`} disabled={s.servings <= MIN_SERVINGS} onClick={() => dispatch({ type: 'SET_RECIPE_SERVINGS', recipeId: s.recipeId, servings: s.servings - 1 })}>
                  −
                </button>
                <span className="stepper__value" data-testid={`servings-${s.recipeId}`} aria-live="polite">{s.servings}</span>
                <button type="button" className="stepper__btn" aria-label={`More servings of ${recipe.name}`} data-testid={`serv-inc-${s.recipeId}`} disabled={s.servings >= MAX_SERVINGS} onClick={() => dispatch({ type: 'SET_RECIPE_SERVINGS', recipeId: s.recipeId, servings: s.servings + 1 })}>
                  +
                </button>
              </div>
              <div className="selected__actions">
                {s.inList ? (
                  <>
                    <span className="in-list" data-testid={`in-list-${s.recipeId}`}>✓ Ingredients in list</span>
                    <button type="button" className="btn btn--link" data-testid={`remove-recipe-list-${s.recipeId}`} onClick={() => dispatch({ type: 'REMOVE_RECIPE_FROM_LIST', recipeId: s.recipeId })}>
                      Remove from list
                    </button>
                  </>
                ) : (
                  <button type="button" className="btn btn--primary btn--small" data-testid={`add-recipe-${s.recipeId}`} onClick={() => dispatch({ type: 'ADD_RECIPE_TO_LIST', recipeId: s.recipeId })}>
                    Add ingredients to list
                  </button>
                )}
                <button type="button" className="btn btn--link" data-testid={`deselect-${s.recipeId}`} onClick={() => dispatch({ type: 'DESELECT_RECIPE', recipeId: s.recipeId })}>
                  Remove recipe
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
