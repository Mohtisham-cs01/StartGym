import { db, refreshDatabase } from '../../db/client';
import { members, payments, settings } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { generateReceiptNumberSync } from '../../db/idGenerators';
import { logActivity } from '../../db/activityLog';
import { calculatePayableFee, formatCurrency, planPayment, PaymentType } from '../../utils/feeCalculations';

export type { PaymentType };
export type PaymentMethod = 'cash' | 'jazzcash' | 'easypaisa';

export interface CollectFeeInput {
  memberId: number;
  /** Integer minor units (paisa) — convert with toMinorUnits() before calling. May be 0 to apply existing credit only. */
  amountReceived: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  notes?: string | null;
}

export interface CollectFeeResult {
  paymentId: number;
  receiptNumber: string;
  monthsCovered: number;
  paymentType: PaymentType;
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

  const plan = planPayment(member.creditBalance, input.amountReceived, payableFee, member.dueDate);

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
      amount: input.amountReceived,
      balanceBefore,
      balanceAfter,
      paymentType: plan.paymentType,
      monthsPaid,
      paymentMethod: input.paymentMethod,
      paymentDate: input.paymentDate,
      coveredFrom: plan.baseDueDate,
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
  await logActivity('fee_collected', `${member.name} paid ${formatCurrency(input.amountReceived, currency)} (${receiptNumber})`, 'payment', paymentId);

  refreshDatabase();
  return { paymentId, receiptNumber, monthsCovered: plan.netMonthsAdvanced, paymentType: plan.paymentType };
}
