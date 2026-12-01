import { ALLERGENS } from '../data/products';
import {
  APPLIANCES,
  FOOD_GROUPS,
  getHouseholdTotals,
  MAX_AGE,
  MAX_MEALS_PER_DAY,
  MAX_MEMBERS,
  MAX_MINUTES,
  MAX_NAME_LENGTH,
  MAX_PACKED_LUNCHES,
  memberLabel,
  MIN_AGE,
  MIN_MEALS_PER_DAY,
  MIN_MINUTES,
  parseOptionalWholeNumber,
  parseWholeNumber,
  RESTRICTIONS,
  type DifficultyPreference,
  type Member,
} from '../lib/household';
import { useAppDispatch, useAppState } from '../state/store';
import { NumberField, SingleChoice, TagInput, ToggleGroup } from './controls';

const DIFFICULTY_OPTIONS = ['Any', 'Easy', 'Intermediate', 'Advanced'] as const satisfies readonly DifficultyPreference[];

interface Props {
  onBrowseRecipes: () => void;
}

export function HouseholdPanel({ onBrowseRecipes }: Props) {
  const { household } = useAppState();
  const dispatch = useAppDispatch();
  const totals = getHouseholdTotals(household);
  const count = household.members.length;

  return (
    <section className="panel" aria-labelledby="household-heading">
      <div className="panel__header">
        <div>
          <h2 id="household-heading">Household setup</h2>
          <p className="hint">Tell us who you are shopping for. Use fictional or first-name-only details; nothing leaves your browser.</p>
        </div>
        <div className="panel__actions">
          <button type="button" className="btn btn--small" data-testid="load-sample" onClick={() => dispatch({ type: 'LOAD_SAMPLE_HOUSEHOLD' })}>
            Load sample household
          </button>
          <button type="button" className="btn btn--link" data-testid="reset-household" onClick={() => dispatch({ type: 'RESET_HOUSEHOLD' })}>
            Reset
          </button>
        </div>
      </div>

      <div className="card-block">
        <div className="members-count">
          <NumberField
            id="member-count"
            testId="member-count"
            label="Number of family members"
            name="Family members"
            value={count}
            min={1}
            max={MAX_MEMBERS}
            hint={`1 to ${MAX_MEMBERS}. Press Enter or leave the field to apply. Reducing the number removes the last profiles.`}
            parse={(raw) => parseWholeNumber(raw, 'Family members', 1, MAX_MEMBERS)}
            onValid={(v) => v !== null && dispatch({ type: 'SET_MEMBER_COUNT', count: v })}
          />
          <div className="stepper stepper--inline" role="group" aria-label="Adjust family size">
            <button type="button" className="stepper__btn" aria-label="Fewer family members" data-testid="members-dec" disabled={count <= 1} onClick={() => dispatch({ type: 'SET_MEMBER_COUNT', count: count - 1 })}>
              −
            </button>
            <button type="button" className="stepper__btn" aria-label="More family members" data-testid="members-inc" disabled={count >= MAX_MEMBERS} onClick={() => dispatch({ type: 'SET_MEMBER_COUNT', count: count + 1 })}>
              +
            </button>
          </div>
        </div>
        <p className="summary-line" data-testid="household-totals">
          Planning <strong>{totals.weeklyMeals}</strong> meals a week for {count} {count === 1 ? 'person' : 'people'}, including{' '}
          <strong>{totals.packedLunches}</strong> school or takeaway lunches.
        </p>
      </div>

      <div className="members">
        {household.members.map((m, index) => (
          <MemberCard key={m.id} member={m} index={index} />
        ))}
      </div>

      <div className="card-block" data-testid="preferences">
        <h3>Cooking and recipe preferences</h3>
        <ToggleGroup
          legend="Appliances available at home"
          options={APPLIANCES}
          selected={household.appliances}
          hint="Leave empty to see recipes for any appliance."
          testIdPrefix="appliance"
          onChange={(appliances) => dispatch({ type: 'UPDATE_HOUSEHOLD', patch: { appliances } })}
        />
        <SingleChoice
          legend="Recipe complexity"
          options={DIFFICULTY_OPTIONS}
          value={household.maxDifficulty}
          hint="Shows recipes up to this level."
          testIdPrefix="difficulty"
          onChange={(maxDifficulty) => dispatch({ type: 'UPDATE_HOUSEHOLD', patch: { maxDifficulty } })}
        />
        <div className="preferences__row">
          <NumberField
            id="max-minutes"
            testId="max-minutes"
            label="Maximum prep + cook time (minutes)"
            name="Time limit"
            value={household.maxMinutes}
            min={MIN_MINUTES}
            max={MAX_MINUTES}
            optional
            placeholder="No limit"
            hint={`${MIN_MINUTES} to ${MAX_MINUTES} minutes. Leave empty for no limit.`}
            parse={(raw) => parseOptionalWholeNumber(raw, 'Time limit', MIN_MINUTES, MAX_MINUTES)}
            onValid={(maxMinutes) => dispatch({ type: 'UPDATE_HOUSEHOLD', patch: { maxMinutes } })}
          />
        </div>
        <ToggleGroup
          legend="Preferred food groups"
          options={FOOD_GROUPS}
          selected={household.foodGroups}
          hint="Recipes must include every group you select."
          testIdPrefix="foodgroup"
          onChange={(foodGroups) => dispatch({ type: 'UPDATE_HOUSEHOLD', patch: { foodGroups } })}
        />
      </div>

      <div className="panel__footer">
        <p className="disclaimer">
          Allergy, diet and calorie information is based on mock data for this prototype. It is not medical or nutritional advice and
          is not a guarantee of allergen safety. Always check real product labels.
        </p>
        <button type="button" className="btn btn--primary" data-testid="browse-recipes" onClick={onBrowseRecipes}>
          See matching recipes
        </button>
      </div>
    </section>
  );
}

function MemberCard({ member, index }: { member: Member; index: number }) {
  const dispatch = useAppDispatch();
  const n = index + 1;
  const update = (patch: Partial<Omit<Member, 'id'>>) => dispatch({ type: 'UPDATE_MEMBER', id: member.id, patch });

  return (
    <article className="card-block member" data-testid={`member-${n}`} aria-label={`Profile for ${memberLabel(member, index)}`}>
      <h3>
        <span className="member__badge" aria-hidden="true">{n}</span> {memberLabel(member, index)}
      </h3>

      <div className="member__grid">
        <div className="field">
          <label htmlFor={`name-${n}`}>
            Name <span className="field__optional">(optional)</span>
          </label>
          <input
            id={`name-${n}`}
            data-testid={`member-${n}-name`}
            value={member.name}
            maxLength={MAX_NAME_LENGTH}
            autoComplete="off"
            placeholder={`Member ${n}`}
            onChange={(e) => update({ name: e.target.value })}
          />
        </div>
        <NumberField
          id={`age-${n}`}
          testId={`member-${n}-age`}
          label="Age"
          name="Age"
          value={member.age}
          min={MIN_AGE}
          max={MAX_AGE}
          hint={`${MIN_AGE} to ${MAX_AGE}`}
          parse={(raw) => parseWholeNumber(raw, 'Age', MIN_AGE, MAX_AGE)}
          onValid={(age) => update({ age })}
        />
        <NumberField
          id={`meals-${n}`}
          testId={`member-${n}-meals`}
          label="Meals per day"
          name="Meals per day"
          value={member.mealsPerDay}
          min={MIN_MEALS_PER_DAY}
          max={MAX_MEALS_PER_DAY}
          hint={`${MIN_MEALS_PER_DAY} to ${MAX_MEALS_PER_DAY}`}
          parse={(raw) => parseWholeNumber(raw, 'Meals per day', MIN_MEALS_PER_DAY, MAX_MEALS_PER_DAY)}
          onValid={(mealsPerDay) => mealsPerDay !== null && update({ mealsPerDay })}
        />
        <NumberField
          id={`lunches-${n}`}
          testId={`member-${n}-lunches`}
          label="School or takeaway lunches per week"
          name="Packed lunches"
          value={member.packedLunchesPerWeek}
          min={0}
          max={MAX_PACKED_LUNCHES}
          hint={`0 to ${MAX_PACKED_LUNCHES}`}
          parse={(raw) => parseWholeNumber(raw, 'Packed lunches', 0, MAX_PACKED_LUNCHES)}
          onValid={(packedLunchesPerWeek) => packedLunchesPerWeek !== null && update({ packedLunchesPerWeek })}
        />
      </div>

      <ToggleGroup
        legend="Food allergies"
        options={ALLERGENS}
        selected={member.allergies}
        testIdPrefix={`allergy-${n}`}
        onChange={(allergies) => update({ allergies })}
      />
      <ToggleGroup
        legend="Dietary restrictions"
        options={RESTRICTIONS}
        selected={member.restrictions}
        testIdPrefix={`restriction-${n}`}
        onChange={(restrictions) => update({ restrictions })}
      />
      <div className="member__grid member__grid--two">
        <TagInput
          id={`likes-${n}`}
          testId={`likes-${n}`}
          label="Foods they like"
          placeholder="e.g. chicken"
          tags={member.likes}
          onChange={(likes) => update({ likes })}
        />
        <TagInput
          id={`dislikes-${n}`}
          testId={`dislikes-${n}`}
          label="Foods they dislike"
          placeholder="e.g. spinach"
          tags={member.dislikes}
          onChange={(dislikes) => update({ dislikes })}
        />
      </div>
    </article>
  );
}
