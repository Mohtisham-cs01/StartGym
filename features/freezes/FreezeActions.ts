import { db, refreshDatabase } from '../../db/client';
import { freezes, members } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { addDays, daysBetween } from '../../utils/feeCalculations';
import { logActivity } from '../../db/activityLog';
// Disabled for MVP - Reserved for Future Version: Notification cancel on freeze
// import { cancelMemberNotification } from '../notifications/NotificationService';

// Creates a freeze record and immediately shifts the member's due date forward
// by the freeze duration, since fee doesn't accrue while frozen.
export async function createFreeze(memberId: number, startDate: string, endDate: string, reason: string | null) {
  const memberRows = await db.select().from(members).where(eq(members.id, memberId));
  const member = memberRows[0];
  if (!member) throw new Error('Member not found');

  // Reject a freeze that overlaps one already on file for this member —
  // without this, two overlapping freezes each shift the due date forward
  // independently, silently double-extending it.
  const existingFreezes = await db.select().from(freezes).where(eq(freezes.memberId, memberId));
  const overlaps = existingFreezes.some((f) => f.startDate <= endDate && f.endDate >= startDate);
  if (overlaps) {
    throw new Error('This member already has a freeze that overlaps these dates. Edit or remove it first.');
  }

  const durationDays = daysBetween(startDate, endDate) + 1;
  const newDueDate = addDays(member.dueDate, durationDays);

  // Both writes must succeed together, or a crash mid-way leaves a freeze
  // record with no matching due-date shift. db.transaction() on expo-sqlite
  // runs synchronously, so no await inside this callback.
  db.transaction((tx) => {
    tx.insert(freezes).values({ memberId, startDate, endDate, reason }).run();
    tx.update(members).set({ dueDate: newDueDate, updatedAt: new Date().toISOString() }).where(eq(members.id, memberId)).run();
  });

  await logActivity('member_frozen', `${member.name} frozen ${startDate} to ${endDate}, due date shifted to ${newDueDate}`, 'member', memberId);

  // Disabled for MVP - Reserved for Future Version: Notification cancel on freeze
  // Frozen members must never be notified — cancel their reminder when frozen.
  // cancelMemberNotification(memberId).catch((e) => console.error('Notification cancel failed:', e));

  refreshDatabase();
}
