import { useState, type FormEvent } from 'react';
import { calculateTotalCents, getBudgetStatus, getRemainingCents, getUtilizationPercent } from '../lib/budget';
import { formatCAD } from '../lib/money';
import { parseBudgetInput } from '../lib/validation';
import { useAppDispatch, useAppState } from '../state/store';
import { AlertBanner } from './AlertBanner';
import { ProgressBar } from './ProgressBar';

export function BudgetSummary() {
  const { budgetCents, items } = useAppState();
  const dispatch = useAppDispatch();

  const [draft, setDraft] = useState(budgetCents === null ? '' : (budgetCents / 100).toFixed(2));
  const [error, setError] = useState<string | null>(null);

  const totalCents = calculateTotalCents(items);
  const status = getBudgetStatus(budgetCents, totalCents);
  const remainingCents = getRemainingCents(budgetCents, totalCents);
  const percent = getUtilizationPercent(budgetCents, totalCents);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const result = parseBudgetInput(draft);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    dispatch({ type: 'SET_BUDGET', cents: result.cents });
    setDraft((result.cents / 100).toFixed(2));
  }

  return (
    <section className={`summary summary--${status}`} aria-label="Budget summary">
      <form className="budget-form" onSubmit={handleSubmit} noValidate>
        <label htmlFor="budget-input">Weekly budget (CAD)</label>
        <div className="budget-form__row">
          <span className="budget-form__prefix" aria-hidden="true">$</span>
          <input
            id="budget-input"
            data-testid="budget-input"
            inputMode="decimal"
            autoComplete="off"
            placeholder="e.g. 100.00"
            value={draft}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'budget-error' : undefined}
            onChange={(e) => {
              setDraft(e.target.value);
              setError(null);
            }}
          />
          <button type="submit" className="btn btn--primary" data-testid="budget-save">
            {budgetCents === null ? 'Set budget' : 'Update budget'}
          </button>
        </div>
        {error && (
          <p id="budget-error" className="field-error" role="alert" data-testid="budget-error">
            {error}
          </p>
        )}
      </form>

      <dl className="stats">
        <div className="stat">
          <dt>Weekly budget</dt>
          <dd data-testid="budget-value">{budgetCents === null ? 'Not set' : formatCAD(budgetCents)}</dd>
        </div>
        <div className="stat">
          <dt>Estimated total</dt>
          <dd data-testid="total-value">{formatCAD(totalCents)}</dd>
        </div>
        <div className="stat stat--remaining">
          <dt>{status === 'over' ? 'Over budget' : 'Remaining'}</dt>
          <dd data-testid="remaining-value">
            {remainingCents === null ? '—' : formatCAD(status === 'over' ? Math.abs(remainingCents) : remainingCents)}
          </dd>
        </div>
      </dl>

      <ProgressBar percent={percent} status={status} />
      <AlertBanner status={status} totalCents={totalCents} budgetCents={budgetCents} />
    </section>
  );
}
