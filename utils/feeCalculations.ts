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

export type PaymentType = 'full' | 'partial' | 'advance';

export interface PaymentPlan {
  /** Whole months this payment itself covers, on top of any legacy correction — 0 for a partial payment. Use `netMonthsAdvanced` to display "how many months did the due date move", which also counts any legacy correction. */
  monthsCovered: number;
  /** Total months the due date actually moved by (legacyShift + monthsCovered) — what to show the owner as "N months covered". Equal to monthsCovered whenever there's no legacy correction, which is every balance going forward. */
  netMonthsAdvanced: number;
  /** Leftover after consuming whole months, always in [0, payableFee) — banked ahead if > 0. */
  newCreditBalance: number;
  newDueDate: string;
  paymentType: PaymentType;
  /** Months a pre-existing out-of-range balance implied the due date should shift by, before this payment (0 for a normal balance). See collectFee's comment for why this exists. */
  legacyShift: number;
  /** creditBalance normalized into [0, payableFee) before this payment is applied — what was truly banked toward the due-date period ending at the (possibly legacy-shifted) starting due date. */
  basePool: number;
  /** `dueDate` after applying `legacyShift` but before this payment's own months — the period this payment is "for". */
  baseDueDate: string;
}

// The single rule collectFee() uses to turn a payment into a new balance and
// due date — pulled out here so the Collect Fee screen's live preview can
// call the exact same function the transaction itself uses, instead of a
// parallel reimplementation that could quietly drift out of sync.
//
// `creditBalance` is a "banked pool" toward the member's NEXT due fee(s) and
// is meant to always stay in [0, payableFee) — never negative. A payment
// greedily consumes whole payableFee-sized chunks from
// (creditBalance + amountReceived); each whole chunk advances the due date
// by one month. Whatever's left over (always < payableFee) is banked as the
// new creditBalance. This one rule handles every combination with no
// special-casing: exact/partial/advance payments, existing credit or
// shortfall, discounts (already folded into payableFee), and freezes
// (orthogonal — a freeze only shifts dueDate, never touches creditBalance).
//
// If `creditBalance` is ever found outside [0, payableFee) — e.g. a
// negative "debt" value from an older signed-ledger design, or an
// overpayment an older buggy version banked as credit without advancing the
// due date far enough — it's normalized first (adjusting dueDate to
// compensate) so any such legacy record self-heals the next time it's paid,
// with no data migration needed. `legacyShift` reports how much of the
// returned due-date movement (if any) came from this normalization rather
// than the new payment itself.
export function planPayment(creditBalance: number, amountReceived: number, payableFee: number, dueDate: string): PaymentPlan {
  // A zero-or-negative payableFee (fully discounted member, or a form field
  // that's simply empty/not typed into yet — e.g. Add Member's live preview
  // renders before the fee is entered) would make both `while` loops below
  // spin forever: `basePool -= payableFee` never changes basePool when
  // payableFee is 0, so `basePool >= payableFee` stays true infinitely and
  // hangs the JS thread. There's nothing meaningful to bank or advance
  // without a real fee, so short-circuit to an inert result instead.
  if (payableFee <= 0) {
    const flatBalance = Math.max(0, creditBalance + amountReceived);
    return {
      monthsCovered: 0, netMonthsAdvanced: 0, newCreditBalance: flatBalance, newDueDate: dueDate,
      paymentType: 'partial', legacyShift: 0, basePool: Math.max(0, creditBalance), baseDueDate: dueDate,
    };
  }

  let basePool = creditBalance;
  let legacyShift = 0;
  while (basePool < 0) { basePool += payableFee; legacyShift--; }
  while (basePool >= payableFee) { basePool -= payableFee; legacyShift++; }
  const baseDueDate = legacyShift !== 0 ? addMonths(dueDate, legacyShift) : dueDate;

  let pool = basePool + amountReceived;
  let monthsCovered = 0;
  while (pool >= payableFee) {
    pool -= payableFee;
    monthsCovered++;
  }
  const newCreditBalance = pool;
  const newDueDate = monthsCovered > 0 ? addMonths(baseDueDate, monthsCovered) : baseDueDate;
  const paymentType: PaymentType = monthsCovered === 0 ? 'partial' : monthsCovered === 1 ? 'full' : 'advance';

  return { monthsCovered, netMonthsAdvanced: legacyShift + monthsCovered, newCreditBalance, newDueDate, paymentType, legacyShift, basePool, baseDueDate };
}

// Splits a received amount into what's actually needed to clear the
// member's current due month (after applying any existing banked credit)
// vs. the surplus beyond that — used when the owner chooses to hand the
// extra back as change rather than bank it toward future months. Always
// returns changeAmount = 0 when the payment doesn't overshoot the current
// due amount, so it's safe to call unconditionally.
export function splitOverpayment(creditBalance: number, amountReceived: number, payableFee: number, dueDate: string): { appliedAmount: number; changeAmount: number } {
  // No real fee to apply anything toward (see planPayment's guard) — the
  // entire amount is surplus.
  if (payableFee <= 0) return { appliedAmount: 0, changeAmount: Math.max(0, amountReceived) };

  const basePlan = planPayment(creditBalance, 0, payableFee, dueDate);
  const neededForCurrentDue = payableFee - basePlan.basePool;
  const appliedAmount = Math.min(amountReceived, neededForCurrentDue);
  const changeAmount = Math.max(0, amountReceived - appliedAmount);
  return { appliedAmount, changeAmount };
}

// Adds `months` calendar months to `dateStr`, clamping the day into the
// target month instead of letting it overflow — e.g. 31 Jan + 1 month must
// land on 28/29 Feb, not roll into March, which is what
// `d.setMonth(d.getMonth() + months)` does when the target month is
// shorter than the source day.
export function addMonths(dateStr: string, months: number): string {
  const d = new Date(dateStr);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const daysInTargetMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, daysInTargetMonth));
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
