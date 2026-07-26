import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { db } from '../../db/client';
import { members, settings, freezes } from '../../db/schema';
import { addDays, todayStr } from '../../utils/feeCalculations';

// Single place all notification logic lives — screens/components only ever
// call these functions (initNotifications, resyncAllNotifications,
// cancelMemberNotification, rescheduleMemberNotification), never touch
// expo-notifications directly. This keeps the "who/when/why" policy in one
// auditable spot instead of scattered across every screen that happens to
// affect a member's due date.
//
// Policy: one local notification per member, scheduled for exactly
// OVERDUE_GRACE_DAYS full days after their due date — i.e. it only fires
// once they've genuinely been unpaid for that long, not on the due date
// itself. Archived, inactive, and currently-frozen members are never
// scheduled. Identified by a per-member id, so rescheduling naturally
// replaces (not duplicates) any previous notification for that member.
const OVERDUE_GRACE_DAYS = 3;
const NOTIFY_HOUR = 9;
const NOTIFY_MINUTE = 0;

function overdueNotificationId(memberId: number): string {
  return `liftdesk-overdue-${memberId}`;
}

async function notificationsEnabledInSettings(): Promise<boolean> {
  const rows = await db.select().from(settings).limit(1);
  return rows[0]?.notificationEnabled ?? true;
}

// Requests permission only if not already decided — never re-prompts a user
// who already denied it (that's an OS-level decision the user makes via
// system Settings, not something to nag about every sync).
async function hasNotificationPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.status === 'granted') return true;
  if (!current.canAskAgain) return false;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.status === 'granted';
}

// Call once at app boot. Sets the notification handler/Android channel —
// separate from permission-requesting, which only happens lazily when a
// notification actually needs to be scheduled (see hasNotificationPermission).
export async function initNotifications(): Promise<void> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#C3F400',
    });
  }
}

// Cancels this member's overdue reminder — call whenever they stop being
// eligible for one (payment received, archived, frozen) or before scheduling
// a fresh one for a new due date, so there's never more than one pending
// notification per member.
export async function cancelMemberNotification(memberId: number): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(overdueNotificationId(memberId)).catch(() => {});
}

// (Re)schedules a single member's overdue reminder based on their *current*
// due date. Safe to call unconditionally after any action that touches a
// member's due date or status — it always cancels any stale notification
// first, then no-ops (leaving it cancelled) if the member isn't currently
// eligible for one.
export async function rescheduleMemberNotification(member: {
  id: number; name: string; dueDate: string; status: string; isArchived: boolean;
}): Promise<void> {
  await cancelMemberNotification(member.id);

  if (member.isArchived || member.status !== 'active') return;
  if (!(await notificationsEnabledInSettings())) return;

  const today = todayStr();
  const activeFreeze = (await db.select().from(freezes)).some(
    (f) => f.memberId === member.id && f.startDate <= today && f.endDate >= today
  );
  if (activeFreeze) return;

  const notifyDateStr = addDays(member.dueDate, OVERDUE_GRACE_DAYS);
  const notifyDate = new Date(notifyDateStr);
  notifyDate.setHours(NOTIFY_HOUR, NOTIFY_MINUTE, 0, 0);
  if (notifyDate.getTime() <= Date.now()) return; // grace period already elapsed relative to now — nothing to schedule

  if (!(await hasNotificationPermission())) return;

  await Notifications.scheduleNotificationAsync({
    identifier: overdueNotificationId(member.id),
    content: {
      title: 'Overdue Fee',
      body: `${member.name}'s fee is overdue by ${OVERDUE_GRACE_DAYS}+ days.`,
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: notifyDate },
  });
}

// Full resync: cancels every pending notification and reschedules from
// scratch based on current data. Call on app boot (state may be stale after
// days away, a restore, or a reboot clearing scheduled alarms) and whenever
// the global "Daily Due Reminder" toggle is turned on in Settings.
export async function resyncAllNotifications(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!(await notificationsEnabledInSettings())) return;

  const allMembers = await db.select().from(members);
  for (const member of allMembers) {
    if (member.isArchived || member.status !== 'active') continue;
    await rescheduleMemberNotification(member);
  }
}

// Call when the global toggle is turned off — cancels everything and does
// not reschedule until re-enabled.
export async function cancelAllNotifications(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
