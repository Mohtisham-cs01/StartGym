import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { db } from '../db/client';
import { feeRecords, members, settings } from '../db/schema';
import { eq } from 'drizzle-orm';

const DAILY_REMINDER_ID = 'liftdesk-daily-reminder';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function setupNotifications() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#4F46E5',
    });
  }

  const { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') {
    await Notifications.requestPermissionsAsync();
  }
}

export async function scheduleDailyReminder(hour: number = 9, minute: number = 0) {
  // Only replace the generic daily reminder, never touch per-member fee reminders
  await Notifications.cancelScheduledNotificationAsync(DAILY_REMINDER_ID).catch(() => {});

  await Notifications.scheduleNotificationAsync({
    identifier: DAILY_REMINDER_ID,
    content: {
      title: 'LiftDesk Daily Check',
      body: 'Check your dashboard to see if any members have fees due today!',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
    },
  });
}

// Cancels the daily reminder plus every scheduled per-member fee reminder, and
// clears the stored notification ids so they don't get treated as still-active.
export async function cancelAllReminders() {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await db.update(feeRecords).set({ notificationId: null }).where(eq(feeRecords.status, 'Unpaid'));
}

type FeeRecordRow = typeof feeRecords.$inferSelect;

async function notificationsAreEnabled(): Promise<boolean> {
  const rows = await db.select().from(settings).limit(1);
  return rows[0]?.notificationEnabled ?? true;
}

// Cancels any previously scheduled reminder for a fee record.
export async function cancelFeeReminder(record: Pick<FeeRecordRow, 'notificationId'>) {
  if (record.notificationId) {
    await Notifications.cancelScheduledNotificationAsync(record.notificationId).catch(() => {});
  }
}

// Schedules a due-date reminder for a specific member's fee record and stores the
// notification id back on the record so it can be cancelled/rescheduled later.
export async function scheduleFeeReminder(record: FeeRecordRow, memberName: string) {
  if (record.status === 'Paid') return;
  if (!(await notificationsAreEnabled())) return;

  const dueDate = new Date(record.dueDate);
  dueDate.setHours(9, 0, 0, 0);
  if (dueDate.getTime() <= Date.now()) return;

  const notificationId = await Notifications.scheduleNotificationAsync({
    content: {
      title: `Fee Due: ${memberName}`,
      body: `${memberName}'s payment of ${record.amount} for ${record.month} ${record.year} is due today.`,
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: dueDate },
  });

  await db.update(feeRecords).set({ notificationId }).where(eq(feeRecords.id, record.id));
}

// Reschedules the reminder for a fee record (e.g. after editing its due date/amount).
export async function rescheduleFeeReminder(record: FeeRecordRow, memberName: string) {
  await cancelFeeReminder(record);
  await scheduleFeeReminder(record, memberName);
}

// Schedules reminders for any unpaid fee record that doesn't have one yet.
// Call this on app start and whenever notifications are re-enabled in Settings.
export async function syncFeeReminders() {
  if (!(await notificationsAreEnabled())) return;

  const unpaid = await db.select().from(feeRecords).where(eq(feeRecords.status, 'Unpaid'));
  const pending = unpaid.filter((r) => !r.notificationId);
  if (pending.length === 0) return;

  const allMembers = await db.select().from(members);
  const nameById = new Map(allMembers.map((m) => [m.id, m.name]));

  for (const record of pending) {
    const memberName = nameById.get(record.memberId);
    if (memberName) await scheduleFeeReminder(record, memberName);
  }
}
