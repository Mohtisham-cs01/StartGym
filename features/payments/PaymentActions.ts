import { db, refreshDatabase } from '../../db/client';
import { members, payments, settings } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { generateReceiptNumberSync } from '../../db/idGenerators';
import { logActivity } from '../../db/activityLog';
import { calculatePayableFee, addMonths, formatCurrency } from '../../utils/feeCalculations';

export type PaymentType = 'full' | 'partial' | 'advance';
export type PaymentMethod = 'cash' | 'jazzcash' | 'easypaisa';

export interface CollectFeeInput {
  memberId: number;
  /** Integer minor units (paisa) — convert with toMinorUnits() before calling. */
  amountReceived: number;
  monthsPaid: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  paymentType: PaymentType;
  notes?: string | null;
}

// Records a fee payment: applies any prior credit/debt, computes the new
// balance and (for full/advance payments) advances the member's due date.
// `creditBalance` on the member is a signed running ledger — positive means
// the gym owes the member (overpayment), negative means the member still owes.
export async function collectFee(input: CollectFeeInput): Promise<{ paymentId: number; receiptNumber: string }> {
  const memberRows = await db.select().from(members).where(eq(members.id, input.memberId));
  const member = memberRows[0];
  if (!member) throw new Error('Member not found');

  const payableFee = calculatePayableFee(member.monthlyFee, member.discountType as any, member.discountValue);
  const expectedAmount = payableFee * input.monthsPaid;

  const due = expectedAmount - member.creditBalance;
  const balanceBefore = due;
  const remaining = due - input.amountReceived;
  const balanceAfter = remaining;
  const newCreditBalance = -remaining;

  const newDueDate = input.paymentType === 'partial' ? member.dueDate : addMonths(member.dueDate, input.monthsPaid);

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
      paymentType: input.paymentType,
      monthsPaid: input.monthsPaid,
      paymentMethod: input.paymentMethod,
      paymentDate: input.paymentDate,
      coveredFrom: member.dueDate,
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
  await logActivity('fee_collected', `${member.name} paid ${formatCurrency(input.amountReceived, currency)} (${receiptNumber})`, 'payment', paymentId);

  refreshDatabase();
  return { paymentId, receiptNumber };
}
