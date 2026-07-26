import { View, Text, TouchableOpacity } from 'react-native';
import { useAppTheme } from '../../constants/theme';
import { useThemeStore, ThemePreference } from '../../store/themeStore';
import { db } from '../../db/client';
import { settings } from '../../db/schema';
import { eq } from 'drizzle-orm';

// Disabled for MVP - Reserved for Future Version: Notification toggles
// import { useEffect, useState } from 'react';
// import { SettingSwitch } from '../../components/settings';
// import { resyncAllNotifications, cancelAllNotifications } from '../notifications/NotificationService';

const THEME_OPTIONS: { value: ThemePreference; label: string; icon: 'light-mode' | 'dark-mode' | 'brightness-auto' }[] = [
  { value: 'light', label: 'Light', icon: 'light-mode' },
  { value: 'dark', label: 'Dark', icon: 'dark-mode' },
  { value: 'system', label: 'System', icon: 'brightness-auto' },
];

export function PreferencesSettings() {
  const { colors, radius, spacing } = useAppTheme();
  const preference = useThemeStore((s) => s.preference);
  const setPreference = useThemeStore((s) => s.setPreference);

  // Disabled for MVP - Reserved for Future Version: notificationEnabled state & settingsId
  // const [settingsId, setSettingsId] = useState<number | null>(null);
  // const [notificationEnabled, setNotificationEnabled] = useState(true);

  // Disabled for MVP - Reserved for Future Version: load settings for notification toggle
  // useEffect(() => {
  //   (async () => {
  //     const rows = await db.select().from(settings).limit(1);
  //     if (rows[0]) {
  //       setSettingsId(rows[0].id);
  //       setNotificationEnabled(rows[0].notificationEnabled);
  //     }
  //   })();
  // }, []);

  const changeTheme = async (value: ThemePreference) => {
    setPreference(value);
    const rows = await db.select().from(settings).limit(1);
    if (rows[0]) {
      await db.update(settings).set({ theme: value }).where(eq(settings.id, rows[0].id));
    }
  };

  // Disabled for MVP - Reserved for Future Version: notification toggle handler
  // const toggleNotifications = async (value: boolean) => {
  //   setNotificationEnabled(value);
  //   if (settingsId) {
  //     await db.update(settings).set({ notificationEnabled: value }).where(eq(settings.id, settingsId));
  //   }
  //   if (value) {
  //     await resyncAllNotifications();
  //   } else {
  //     await cancelAllNotifications();
  //   }
  // };

  return (
    <View>
      <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 8 }}>Theme</Text>
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg }}>
        {THEME_OPTIONS.map((opt) => {
          const active = preference === opt.value;
          return (
            <TouchableOpacity
              key={opt.value}
              onPress={() => changeTheme(opt.value)}
              accessibilityRole="button"
              accessibilityLabel={`${opt.label} theme`}
              accessibilityState={{ selected: active }}
              style={{
                flex: 1, alignItems: 'center', paddingVertical: 12, gap: 4,
                borderRadius: radius.md,
                backgroundColor: active ? colors.primary : colors.surfaceAlt,
                borderWidth: 1, borderColor: active ? colors.primary : colors.border,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: active ? colors.onPrimary : colors.textSecondary }}>{opt.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Disabled for MVP - Reserved for Future Version: Overdue Notification Toggle */}
      {/*
      <SettingSwitch
        label="Overdue Fee Reminders"
        subtitle="Best-effort notification 3+ days after a member's fee is overdue"
        value={notificationEnabled}
        onValueChange={toggleNotifications}
      />
      */}
    </View>
  );
}
