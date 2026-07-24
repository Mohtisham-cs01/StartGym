import { db, refreshDatabase } from '../../db/client';
import { freezes, members } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { addDays, daysBetween } from '../../utils/feeCalculations';
import { logActivity } from '../../db/activityLog';

// Creates a freeze record and immediately shifts the member's due date forward
// by the freeze duration, since fee doesn't accrue while frozen.
export async function createFreeze(memberId: number, startDate: string, endDate: string, reason: string | null) {
  const memberRows = await db.select().from(members).where(eq(members.id, memberId));
  const member = memberRows[0];
  if (!member) throw new Error('Member not found');

  await db.insert(freezes).values({ memberId, startDate, endDate, reason });

  const durationDays = daysBetween(startDate, endDate) + 1;
  const newDueDate = addDays(member.dueDate, durationDays);

  await db.update(members).set({ dueDate: newDueDate, updatedAt: new Date().toISOString() }).where(eq(members.id, memberId));

  await logActivity('member_frozen', `${member.name} frozen ${startDate} to ${endDate}, due date shifted to ${newDueDate}`, 'member', memberId);
  refreshDatabase();
}
