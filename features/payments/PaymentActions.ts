import { db, refreshDatabase } from '../../db/client';
import { members, payments, settings } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { generateReceiptNumberSync } from '../../db/idGenerators';
import { logActivity } from '../../db/activityLog';
// Disabled for MVP - Reserved for Future Version: Notification reschedule after fee payment
// import { rescheduleMemberNotification } from '../notifications/NotificationService';
import { calculatePayableFee, formatCurrency, planPayment, splitOverpayment, PaymentType } from '../../utils/feeCalculations';

export type { PaymentType };
export type PaymentMethod = 'cash' | 'jazzcash' | 'easypaisa';

export interface CollectFeeInput {
  memberId: number;
  /** Integer minor units (paisa) — convert with toMinorUnits() before calling. May be 0 to apply existing credit only. */
  amountReceived: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  notes?: string | null;
  /**
   * How to handle money beyond what's needed to clear the current due
   * month: 'bank' (default) keeps it as credit and advances the due date as
   * many months as it covers; 'return' applies only what's needed for the
   * current month and treats the rest as change handed back to the member
   * (recorded in notes, not banked or counted toward future months).
   */
  overpaymentHandling?: 'bank' | 'return';
}

export interface CollectFeeResult {
  paymentId: number;
  receiptNumber: string;
  monthsCovered: number;
  paymentType: PaymentType;
  changeReturned: number;
}

// Records a fee payment. The actual balance/due-date math lives in
// utils/feeCalculations.ts's planPayment() — shared with the Collect Fee
// screen's live preview so the number the owner sees before submitting is
// guaranteed to match what actually gets written, not a parallel
// reimplementation that could drift out of sync.
export async function collectFee(input: CollectFeeInput): Promise<CollectFeeResult> {
  const memberRows = await db.select().from(members).where(eq(members.id, input.memberId));
  const member = memberRows[0];
  if (!member) throw new Error('Member not found');
  if (input.amountReceived < 0) throw new Error('Amount received cannot be negative.');

  const payableFee = calculatePayableFee(member.monthlyFee, member.discountType as any, member.discountValue);
  if (payableFee <= 0) throw new Error('This member has no payable fee to collect (fully discounted).');

  // If the member is paying late (paymentDate > dueDate), restart their
  // billing cycle from the date they actually paid, forgiving any skipped
  // months (standard local gym behavior). If they are paying early, keep
  // the existing due date so they don't lose days.
  const effectiveDueDate = input.paymentDate > member.dueDate ? input.paymentDate : member.dueDate;

  // "return" hands back anything beyond the current due month as change
  // instead of banking it as credit — only the applied portion ever reaches
  // planPayment, so the ledger/due-date effect is identical to a normal
  // payment of exactly that (smaller) amount.
  const { appliedAmount, changeAmount } = input.overpaymentHandling === 'return'
    ? splitOverpayment(member.creditBalance, input.amountReceived, payableFee, effectiveDueDate)
    : { appliedAmount: input.amountReceived, changeAmount: 0 };

  const plan = planPayment(member.creditBalance, appliedAmount, payableFee, effectiveDueDate);

  if (plan.monthsCovered === 0 && plan.legacyShift === 0 && input.amountReceived === 0) {
    throw new Error('Existing credit is not enough to cover the monthly fee — enter an amount to collect.');
  }

  const monthsPaid = Math.max(plan.netMonthsAdvanced, 1);

  // Receipt-display balance snapshot (positive = still owed, negative =
  // credit banked ahead) — kept in this sign convention for backward
  // compatibility with existing receipt/PDF rendering.
  const balanceBefore = payableFee - plan.basePool;
  const balanceAfter = plan.monthsCovered > 0 ? -plan.newCreditBalance : payableFee - plan.newCreditBalance;

  // The payment insert, member balance/due-date update, and receipt-counter
  // bump must all succeed or all fail together — otherwise a crash mid-write
  // could record a payment without advancing the due date (or vice versa),
  // or permanently skip a receipt number. db.transaction() on expo-sqlite
  // runs synchronously, so this callback must not use await — see
  // generateReceiptNumberSync's comment.
  const { paymentId, receiptNumber } = db.transaction((tx) => {
    const txReceiptNumber = generateReceiptNumberSync(tx);

    const inserted = tx.insert(payments).values({
      memberId: input.memberId,
      receiptNumber: txReceiptNumber,
      // Net revenue actually kept — when change is returned, the handed-back
      // portion was never really the gym's income, so it's excluded here
      // (see changeGiven) rather than inflating collected-revenue reports.
      amount: appliedAmount,
      balanceBefore,
      balanceAfter,
      paymentType: plan.paymentType,
      monthsPaid,
      paymentMethod: input.paymentMethod,
      paymentDate: input.paymentDate,
      coveredFrom: plan.baseDueDate,
      changeGiven: changeAmount,
      notes: input.notes || null,
      memberNameAtPayment: member.name,
      feeAtPayment: member.monthlyFee,
      discountAtPayment: member.discountValue,
    }).returning({ id: payments.id }).get();

    tx.update(members)
      .set({ dueDate: plan.newDueDate, creditBalance: plan.newCreditBalance, updatedAt: new Date().toISOString() })
      .where(eq(members.id, input.memberId))
      .run();

    return { paymentId: inserted.id, receiptNumber: txReceiptNumber };
  });

  const settingsRows = await db.select().from(settings).limit(1);
  const currency = settingsRows[0]?.currency ?? 'PKR';
  const activityNote = changeAmount > 0
    ? `${member.name} paid ${formatCurrency(input.amountReceived, currency)}, ${formatCurrency(changeAmount, currency)} change returned (${receiptNumber})`
    : `${member.name} paid ${formatCurrency(input.amountReceived, currency)} (${receiptNumber})`;
  await logActivity('fee_collected', activityNote, 'payment', paymentId);

  // Disabled for MVP - Reserved for Future Version: Notification reschedule after fee payment
  // Best-effort: reschedule the overdue reminder to the new due date.
  // rescheduleMemberNotification({
  //   id: member.id, name: member.name, dueDate: plan.newDueDate, status: member.status, isArchived: member.isArchived,
  // }).catch((e) => console.error('Notification reschedule failed:', e));

  refreshDatabase();
  return { paymentId, receiptNumber, monthsCovered: plan.netMonthsAdvanced, paymentType: plan.paymentType, changeReturned: changeAmount };
}
