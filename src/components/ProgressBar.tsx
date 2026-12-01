import type { BudgetStatus } from '../lib/budget';

interface Props {
  percent: number | null;
  status: BudgetStatus;
}

export function ProgressBar({ percent, status }: Props) {
  const shown = percent ?? 0;
  return (
    <div className="progress">
      <div
        className={`progress__track progress__track--${status}`}
        role="progressbar"
        aria-label="Budget used"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(100, Math.round(shown))}
        aria-valuetext={percent === null ? 'No budget set' : `${percent.toFixed(2)}% of budget used`}
      >
        <div className="progress__fill" style={{ width: `${Math.min(100, shown)}%` }} />
      </div>
      <p className="progress__label" data-testid="utilization">
        {percent === null ? 'Set a budget to track usage' : `${percent.toFixed(2)}% of budget used`}
      </p>
    </div>
  );
}
