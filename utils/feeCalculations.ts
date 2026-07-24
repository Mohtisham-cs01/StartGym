export type DiscountType = 'flat' | 'percent' | 'none';

// Payable fee after applying a member's discount to their monthly fee.
export function calculatePayableFee(monthlyFee: number, discountType: DiscountType, discountValue: number): number {
  if (discountType === 'flat') return Math.max(0, monthlyFee - discountValue);
  if (discountType === 'percent') return Math.max(0, monthlyFee - (monthlyFee * discountValue) / 100);
  return monthlyFee;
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

export function formatMoney(amount: number, currency: string = 'PKR'): string {
  const rounded = Math.round(amount).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${currency} ${rounded}`;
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
