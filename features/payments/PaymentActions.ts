import { db, refreshDatabase } from '../../db/client';
import { members, payments, settings } from '../../db/schema';
import { desc, eq } from 'drizzle-orm';
import { generateReceiptNumberSync } from '../../db/idGenerators';
import { logActivity } from '../../db/activityLog';
// Disabled for MVP - Reserved for Future Version: Notification reschedule after fee payment
// import { rescheduleMemberNotification } from '../notifications/NotificationService';
import { calculatePayableFee, formatCurrency, addMonths, PaymentType } from '../../utils/feeCalculations';
// Disabled for MVP - Reserved for Future Version: planPayment, splitOverpayment (credit ledger, partial/advance payments)
// import { planPayment, splitOverpayment } from '../../utils/feeCalculations';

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
   * Disabled for MVP - Reserved for Future Version:
   * How to handle money beyond what's needed to clear the current due
   * month: 'bank' (default) keeps it as credit and advances the due date as
   * many months as it covers; 'return' applies only what's needed for the
   * current month and treats the rest as change handed back to the member.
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

// Records a fee payment.
// MVP: Simple monthly cycle — each payment advances the due date by exactly
// 1 month from the payment date. No credit ledger, no partial/advance logic.
export async function collectFee(input: CollectFeeInput): Promise<CollectFeeResult> {
  const memberRows = await db.select().from(members).where(eq(members.id, input.memberId));
  const member = memberRows[0];
  if (!member) throw new Error('Member not found');
  if (input.amountReceived < 0) throw new Error('Amount received cannot be negative.');

  const payableFee = calculatePayableFee(member.monthlyFee, member.discountType as any, member.discountValue);
  if (payableFee <= 0) throw new Error('This member has no payable fee to collect (fully discounted).');

  // ── Duplicate payment guard (business-logic layer) ──────────────────────────
  // Derive the billing period from payment history — not just member.dueDate —
  // so the check is robust even when the owner manually changes the payment date.
  //
  // Each payment stores coveredFrom (the billing period start) and monthsPaid.
  // That payment covers the interval [coveredFrom, coveredFrom + monthsPaid months).
  // Block the new payment if the selected paymentDate falls inside that window.
  const latestPayments = await db
    .select({ coveredFrom: payments.coveredFrom, monthsPaid: payments.monthsPaid })
    .from(payments)
    .where(eq(payments.memberId, input.memberId))
    .orderBy(desc(payments.coveredFrom))
    .limit(1);

  if (latestPayments.length > 0) {
    const last = latestPayments[0];
    const coveredPeriodEnd = addMonths(last.coveredFrom, last.monthsPaid);
    if (input.paymentDate >= last.coveredFrom && input.paymentDate < coveredPeriodEnd) {
      throw new Error("This month's fee has already been collected.");
    }
  }

  // ── MVP: Simple 1-month cycle ────────────────────────────────────────────────
  // Disabled for MVP - Reserved for Future Version: credit ledger, partial/advance payment math
  // const effectiveDueDate = input.paymentDate > member.dueDate ? input.paymentDate : member.dueDate;
  // const { appliedAmount, changeAmount } = input.overpaymentHandling === 'return'
  //   ? splitOverpayment(member.creditBalance, input.amountReceived, payableFee, effectiveDueDate)
  //   : { appliedAmount: input.amountReceived, changeAmount: 0 };
  // const plan = planPayment(member.creditBalance, appliedAmount, payableFee, effectiveDueDate);

  const monthsPaid = 1;
  const paymentType: PaymentType = 'full';
  // New due date = payment date + 1 month — starts a fresh billing cycle.
  const newDueDate = addMonths(input.paymentDate, monthsPaid);
  // The billing period this payment is for is the current member.dueDate.
  const coveredFrom = member.dueDate;
  // MVP: No credit ledger — reset to 0 after each payment.
  const newCreditBalance = 0;
  const changeAmount = 0;

  // Receipt-display balance snapshot.
  // balanceBefore: what they owed (1 full month); balanceAfter: 0 (paid in full).
  const balanceBefore = payableFee;
  const balanceAfter = 0;

  // The payment insert, member due-date update, and receipt-counter bump must
  // all succeed or all fail together — see original collectFee comment for why.
  const { paymentId, receiptNumber } = db.transaction((tx) => {
    const txReceiptNumber = generateReceiptNumberSync(tx);

    const inserted = tx.insert(payments).values({
      memberId: input.memberId,
      receiptNumber: txReceiptNumber,
      amount: input.amountReceived,
      balanceBefore,
      balanceAfter,
      paymentType,
      monthsPaid,
      paymentMethod: input.paymentMethod,
      paymentDate: input.paymentDate,
      coveredFrom,
      changeGiven: changeAmount,
      notes: input.notes || null,
      memberNameAtPayment: member.name,
      feeAtPayment: member.monthlyFee,
      discountAtPayment: member.discountValue,
    }).returning({ id: payments.id }).get();

    tx.update(members)
      .set({ dueDate: newDueDate, creditBalance: newCreditBalance, updatedAt: new Date().toISOString() })
      .where(eq(members.id, input.memberId))
      .run();

    return { paymentId: inserted.id, receiptNumber: txReceiptNumber };
  });

  const settingsRows = await db.select().from(settings).limit(1);
  const currency = settingsRows[0]?.currency ?? 'PKR';
  const activityNote = `${member.name} paid ${formatCurrency(input.amountReceived, currency)} (${receiptNumber})`;
  await logActivity('fee_collected', activityNote, 'payment', paymentId);

  // Disabled for MVP - Reserved for Future Version: Notification reschedule after fee payment
  // rescheduleMemberNotification({
  //   id: member.id, name: member.name, dueDate: newDueDate, status: member.status, isArchived: member.isArchived,
  // }).catch((e) => console.error('Notification reschedule failed:', e));

  refreshDatabase();
  return { paymentId, receiptNumber, monthsCovered: monthsPaid, paymentType, changeReturned: changeAmount };
}
