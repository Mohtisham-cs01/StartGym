export type DiscountType = 'flat' | 'percent' | 'none';

// --- Minor-unit (paisa) money helpers ---------------------------------------
// Every monetary DB column stores an integer number of minor units (1/100 of
// the display currency — paisa for PKR) instead of a float amount, so summing
// thousands of payments never accumulates floating-point drift. Convert to a
// major-unit (rupee) value only at the UI boundary — forms, receipts, CSV
// export — never for storage or running totals.

// Rupees (possibly fractional, e.g. straight from a text input) -> integer
// minor units, rounded to the nearest paisa.
export function toMinorUnits(majorAmount: number): number {
  return Math.round(majorAmount * 100);
}

// Integer minor units -> rupees. Only needed where code genuinely operates on
// the major-unit value (e.g. prefilling a rupee text input) — most display
// code should call formatCurrency directly instead.
export function fromMinorUnits(minorAmount: number): number {
  return minorAmount / 100;
}

// Formats an integer minor-unit amount as "PKR 1,234" — this app has always
// displayed whole rupees (no paisa), so the minor-unit remainder is rounded
// away here rather than shown.
export function formatCurrency(minorAmount: number, currency: string = 'PKR'): string {
  const rupees = Math.round(minorAmount / 100);
  const formatted = rupees.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${currency} ${formatted}`;
}

// Payable fee after applying a member's discount to their monthly fee.
// `monthlyFeeMinor` and the return value are integer minor units. When
// discountType is 'percent', discountValue is a plain 0-100 percentage (not
// minor units); when 'flat', discountValue is itself minor units — the two
// discount kinds share one column but are never mixed in the same read.
export function calculatePayableFee(monthlyFeeMinor: number, discountType: DiscountType, discountValue: number): number {
  if (discountType === 'flat') return Math.max(0, Math.round(monthlyFeeMinor - discountValue));
  if (discountType === 'percent') return Math.max(0, Math.round(monthlyFeeMinor - (monthlyFeeMinor * discountValue) / 100));
  return monthlyFeeMinor;
}

export function addMonths(dateStr: string, months: number): string {
  const d = new Date(dateStr);
  d.setMonth(d.getMonth() + months);
  return d.toISOString().split('T')[0];
}

export function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

// Whole days between two YYYY-MM-DD dates (b - a). Positive means b is later.
export function daysBetween(a: string, b: string): number {
  const start = new Date(a);
  start.setHours(0, 0, 0, 0);
  const end = new Date(b);
  end.setHours(0, 0, 0, 0);
  return Math.round((end.getTime() - start.getTime()) / 86400000);
}

export function todayStr(): string {
  return new Date().toISOString().split('T')[0];
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// Human label for a payment covering `monthsPaid` months starting at `dueDateBefore`,
// e.g. "August 2026" or "August–October 2026" for multi-month advance payments.
export function monthsCoveredLabel(dueDateBefore: string, monthsPaid: number): string {
  const start = new Date(dueDateBefore);
  const startLabel = `${MONTH_NAMES[start.getMonth()]} ${start.getFullYear()}`;
  if (monthsPaid <= 1) return startLabel;

  const end = new Date(dueDateBefore);
  end.setMonth(end.getMonth() + monthsPaid - 1);
  const endLabel = `${MONTH_NAMES[end.getMonth()]} ${end.getFullYear()}`;
  return `${MONTH_NAMES[start.getMonth()]}–${endLabel}`;
}
