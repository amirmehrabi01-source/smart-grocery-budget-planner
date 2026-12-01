import { calculateTotalCents, countUnits, getBudgetStatus, getRemainingCents } from '../lib/budget';
import { formatCAD } from '../lib/money';
import { useAppState } from '../state/store';

/** Compact fixed bar shown on small screens so totals stay visible while browsing. */
export function MobileBar() {
  const { budgetCents, items } = useAppState();
  const total = calculateTotalCents(items);
  const status = getBudgetStatus(budgetCents, total);
  const remaining = getRemainingCents(budgetCents, total);

  return (
    <a className={`mobile-bar mobile-bar--${status}`} href="#shopping-list" data-testid="mobile-bar">
      <span>
        {countUnits(items)} items · <strong>{formatCAD(total)}</strong>
      </span>
      <span>
        {remaining === null
          ? 'No budget set'
          : remaining < 0
            ? `${formatCAD(-remaining)} over`
            : `${formatCAD(remaining)} left`}
      </span>
      <span aria-hidden="true">View list ↓</span>
    </a>
  );
}
