import { db, refreshDatabase } from '../../db/client';
import { feeRecords, members } from '../../db/schema';
import { eq } from 'drizzle-orm';


export async function markFeeAsPaid(feeRecordId: number) {
  const records = await db.select().from(feeRecords).where(eq(feeRecords.id, feeRecordId));
  const record = records[0];
  if (!record) throw new Error('Fee record not found');
  if (record.status === 'Paid') return;

  const memberResult = await db.select().from(members).where(eq(members.id, record.memberId));
  const member = memberResult[0];
  if (!member) throw new Error('Member not found');



  await db.update(feeRecords)
    .set({ status: 'Paid', paidAt: new Date().toISOString() })
    .where(eq(feeRecords.id, feeRecordId))
    .returning({ id: feeRecords.id });

  const nextDueDate = new Date(record.dueDate);
  nextDueDate.setMonth(nextDueDate.getMonth() + 1);
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const dueMonth = monthNames[nextDueDate.getMonth()];
  const dueYear = nextDueDate.getFullYear();

  await db.insert(feeRecords).values({
    memberId: record.memberId,
    month: dueMonth,
    year: dueYear,
    amount: member.monthlyFee,
    status: 'Unpaid',
    dueDate: nextDueDate.toISOString().split('T')[0],
  }).returning({ id: feeRecords.id });

  // Force refresh live queries
  refreshDatabase();
}
