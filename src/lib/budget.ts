import { getProduct } from '../data/products';

export interface ListItem {
  productId: string;
  quantity: number;
}

/** Sum of price × quantity in integer cents. Unknown product ids are ignored. */
export function calculateTotalCents(items: ListItem[]): number {
  return items.reduce((sum, item) => {
    const product = getProduct(item.productId);
    return product ? sum + product.priceCents * item.quantity : sum;
  }, 0);
}

export function countUnits(items: ListItem[]): number {
  return items.reduce((n, item) => n + item.quantity, 0);
}

/** none = no budget set yet; reached = total is exactly the budget; over = total exceeds it. */
export type BudgetStatus = 'none' | 'under' | 'reached' | 'over';

export function getBudgetStatus(budgetCents: number | null, totalCents: number): BudgetStatus {
  if (budgetCents === null) return 'none';
  if (totalCents === budgetCents) return 'reached';
  return totalCents > budgetCents ? 'over' : 'under';
}

/** Remaining budget in cents. Negative when over budget. Null when no budget is set. */
export function getRemainingCents(budgetCents: number | null, totalCents: number): number | null {
  return budgetCents === null ? null : budgetCents - totalCents;
}

/** Percent of budget used, rounded to 2 decimals (e.g. 32.45). Null when no budget is set. */
export function getUtilizationPercent(budgetCents: number | null, totalCents: number): number | null {
  if (budgetCents === null || budgetCents <= 0) return null;
  return Math.round((totalCents * 10000) / budgetCents) / 100;
}
