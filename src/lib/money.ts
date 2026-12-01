/** All money in this app is stored as integer cents (CAD) to avoid floating-point errors. */

const cadFormatter = new Intl.NumberFormat('en-CA', {
  style: 'currency',
  currency: 'CAD',
});

/** Format integer cents as a CAD string, e.g. 3245 -> "$32.45". Negative values keep their sign. */
export function formatCAD(cents: number): string {
  return cadFormatter.format(cents / 100);
}
