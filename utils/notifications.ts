import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { db } from '../db/client';
import { members, settings, freezes } from '../db/schema';
import { todayStr } from './feeCalculations';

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
      lightColor: '#C3F400',
    });
  }

  const { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') {
    await Notifications.requestPermissionsAsync();
  }
}

async function notificationsAreEnabled(): Promise<boolean> {
  const rows = await db.select().from(settings).limit(1);
  return rows[0]?.notificationEnabled ?? true;
}

// Schedules a single daily notification listing today's due members. Since
// Expo local notifications can't reliably compute dynamic content in the
// background (especially on iOS), this is a best-effort reminder — the
// Dashboard's Overdue Banner is the primary, always-accurate source.
export async function scheduleDailyReminder(hour: number = 9, minute: number = 0) {
  await Notifications.cancelScheduledNotificationAsync(DAILY_REMINDER_ID).catch(() => {});

  if (!(await notificationsAreEnabled())) return;

  await Notifications.scheduleNotificationAsync({
    identifier: DAILY_REMINDER_ID,
    content: {
      title: "Today's Due Members",
      body: 'Open LiftDesk to see which members have fees due today.',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
    },
  });
}

export async function cancelAllReminders() {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

// Returns members due today, excluding archived/inactive/currently-frozen members.
export async function getMembersDueToday() {
  const today = todayStr();
  const [allMembers, allFreezes] = await Promise.all([
    db.select().from(members),
    db.select().from(freezes),
  ]);
  const frozenIds = new Set(allFreezes.filter((f) => f.startDate <= today && f.endDate >= today).map((f) => f.memberId));
  return allMembers.filter((m) => !m.isArchived && m.status === 'active' && !frozenIds.has(m.id) && m.dueDate === today);
}

// Call on app start and whenever notifications are re-enabled in Settings.
export async function syncFeeReminders() {
  if (!(await notificationsAreEnabled())) return;
  await scheduleDailyReminder();
}
