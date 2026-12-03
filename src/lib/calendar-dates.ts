/**
 * Loan dates are calendar dates (`YYYY-MM-DD`). The date picker works in
 * local `Date`s, so convert through the date parts: `new Date('YYYY-MM-DD')`
 * is UTC midnight, which is the previous day west of Greenwich.
 */
export function isoToDate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function dateToIso(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}
