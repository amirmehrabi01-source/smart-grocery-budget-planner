export const MAX_BUDGET_CENTS = 1_000_000; // $10,000.00
export const MAX_QUANTITY = 99;

export type BudgetParseResult =
  | { ok: true; cents: number }
  | { ok: false; error: string };

/**
 * Parse a user-typed budget (e.g. "100", "$1,250.50") into integer cents.
 * Parsing is string-based (no floats). Rejects empty, non-numeric, negative, zero,
 * more than 2 decimals, and anything above the maximum.
 */
export function parseBudgetInput(raw: string): BudgetParseResult {
  const text = raw.trim().replace(/^\$/, '').replace(/,/g, '').trim();

  if (text === '') return { ok: false, error: 'Enter a weekly budget amount.' };
  if (text.startsWith('-')) return { ok: false, error: 'Budget cannot be negative.' };
  if (!/^\d+(\.\d{1,2})?$/.test(text)) {
    return {
      ok: false,
      error: 'Enter a valid dollar amount, like 100 or 100.50.',
    };
  }

  const [dollars, fraction = ''] = text.split('.');
  const cents = Number(dollars) * 100 + Number(fraction.padEnd(2, '0'));

  if (cents <= 0) return { ok: false, error: 'Budget must be greater than $0.00.' };
  if (cents > MAX_BUDGET_CENTS) {
    return { ok: false, error: 'Budget cannot be more than $10,000.00.' };
  }
  return { ok: true, cents };
}

export function clampQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) return 1;
  return Math.min(MAX_QUANTITY, Math.max(1, Math.trunc(quantity)));
}
