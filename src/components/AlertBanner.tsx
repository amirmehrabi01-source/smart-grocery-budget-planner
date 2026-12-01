import type { BudgetStatus } from '../lib/budget';
import { formatCAD } from '../lib/money';

interface Props {
  status: BudgetStatus;
  totalCents: number;
  budgetCents: number | null;
}

/** "reached" (exactly 100%) and "over" (> 100%) are deliberately distinct in wording, icon and colour. */
export function AlertBanner({ status, totalCents, budgetCents }: Props) {
  if (status === 'none') {
    return (
      <p className="hint" data-testid="alert-none">
        Set a weekly budget to start tracking your spending.
      </p>
    );
  }

  if (status === 'reached' && budgetCents !== null) {
    return (
      <div className="alert alert--reached" role="status" data-testid="alert-reached">
        <span className="alert__icon" aria-hidden="true">!</span>
        <div>
          <strong>Budget reached.</strong> Your list totals exactly {formatCAD(budgetCents)}. Adding more will put you
          over budget.
        </div>
      </div>
    );
  }

  if (status === 'over' && budgetCents !== null) {
    return (
      <div className="alert alert--over" role="alert" data-testid="alert-over">
        <span className="alert__icon" aria-hidden="true">×</span>
        <div>
          <strong>Over budget by {formatCAD(totalCents - budgetCents)}.</strong> Remove items or lower quantities to get
          back within {formatCAD(budgetCents)}.
        </div>
      </div>
    );
  }

  return null;
}
