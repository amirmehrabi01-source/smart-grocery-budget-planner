import { PRODUCTS } from '../data/products';
import { calculateTotalCents, getBudgetStatus, getRemainingCents, getUtilizationPercent } from './budget';
import { formatCAD } from './money';
import { clampQuantity, parseBudgetInput } from './validation';

describe('formatCAD', () => {
  it('formats integer cents as CAD', () => {
    expect(formatCAD(0)).toBe('$0.00');
    expect(formatCAD(3245)).toBe('$32.45');
    expect(formatCAD(100000)).toMatch(/^\$1,000\.00$/);
  });
});

describe('parseBudgetInput (AC-01, AC-05)', () => {
  it.each([
    ['100', 10000],
    ['100.5', 10050],
    ['$1,250.50', 125050],
    ['  75.05 ', 7505],
    ['0.01', 1],
    ['10000', 1_000_000],
  ])('accepts %s', (input, cents) => {
    expect(parseBudgetInput(input)).toEqual({ ok: true, cents });
  });

  it.each(['', '   ', '-5', '-0.01', '0', '0.00', 'abc', '12abc', '1.234', '1e3', '10000.01', '99999999', '$', '.', '1..2', 'NaN', 'Infinity'])(
    'rejects %j',
    (input) => {
      const r = parseBudgetInput(input);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error.length).toBeGreaterThan(0);
    },
  );

  it('does not suffer float rounding (e.g. 19.99, 0.29)', () => {
    expect(parseBudgetInput('19.99')).toEqual({ ok: true, cents: 1999 });
    expect(parseBudgetInput('0.29')).toEqual({ ok: true, cents: 29 });
    expect(parseBudgetInput('1.15')).toEqual({ ok: true, cents: 115 });
  });
});

describe('clampQuantity', () => {
  it('keeps quantities within 1..99', () => {
    expect(clampQuantity(0)).toBe(1);
    expect(clampQuantity(-4)).toBe(1);
    expect(clampQuantity(150)).toBe(99);
    expect(clampQuantity(2.9)).toBe(2);
    expect(clampQuantity(NaN)).toBe(1);
  });
});

describe('catalog', () => {
  it('has 20 products with unique ids, integer cent prices and multiple categories', () => {
    expect(PRODUCTS).toHaveLength(20);
    expect(new Set(PRODUCTS.map((p) => p.id)).size).toBe(20);
    expect(PRODUCTS.every((p) => Number.isInteger(p.priceCents) && p.priceCents > 0)).toBe(true);
    expect(new Set(PRODUCTS.map((p) => p.category)).size).toBeGreaterThanOrEqual(5);
  });
});

describe('budget calculations', () => {
  it('returns 0 for an empty list (AC-10)', () => {
    expect(calculateTotalCents([])).toBe(0);
  });

  it('matches the example basket in the requirements: $32.45, $67.55 left, 32.45% used', () => {
    const basket = [
      { productId: 'milk', quantity: 2 },
      { productId: 'eggs', quantity: 1 },
      { productId: 'chicken', quantity: 1 },
      { productId: 'bread', quantity: 1 },
    ];
    const total = calculateTotalCents(basket);
    expect(total).toBe(3245);
    expect(getRemainingCents(10000, total)).toBe(6755);
    expect(getUtilizationPercent(10000, total)).toBe(32.45);
  });

  it('ignores unknown product ids', () => {
    expect(calculateTotalCents([{ productId: 'nope', quantity: 3 }])).toBe(0);
  });

  it('classifies status at the boundaries (AC-04)', () => {
    expect(getBudgetStatus(null, 500)).toBe('none');
    expect(getBudgetStatus(1000, 999)).toBe('under');
    expect(getBudgetStatus(1000, 1000)).toBe('reached');
    expect(getBudgetStatus(1000, 1001)).toBe('over');
    expect(getBudgetStatus(1000, 0)).toBe('under');
  });

  it('reports negative remaining when over budget', () => {
    expect(getRemainingCents(1000, 1500)).toBe(-500);
    expect(getRemainingCents(null, 1500)).toBeNull();
  });
});
