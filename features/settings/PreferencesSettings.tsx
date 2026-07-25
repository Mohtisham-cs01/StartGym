import { View, Text, Switch, TouchableOpacity, StyleSheet } from 'react-native';
import { useEffect, useState } from 'react';
import { db } from '../../db/client';
import { settings } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { useAppTheme } from '../../constants/theme';
import { useThemeStore, ThemePreference } from '../../store/themeStore';
import { syncFeeReminders, cancelAllReminders } from '../../utils/notifications';

const THEME_OPTIONS: { value: ThemePreference; label: string; icon: 'light-mode' | 'dark-mode' | 'brightness-auto' }[] = [
  { value: 'light', label: 'Light', icon: 'light-mode' },
  { value: 'dark', label: 'Dark', icon: 'dark-mode' },
  { value: 'system', label: 'System', icon: 'brightness-auto' },
];

export function PreferencesSettings() {
  const { colors, radius, spacing } = useAppTheme();
  const preference = useThemeStore((s) => s.preference);
  const setPreference = useThemeStore((s) => s.setPreference);
  const [settingsId, setSettingsId] = useState<number | null>(null);
  const [notificationEnabled, setNotificationEnabled] = useState(true);

  useEffect(() => {
    (async () => {
      const rows = await db.select().from(settings).limit(1);
      if (rows[0]) {
        setSettingsId(rows[0].id);
        setNotificationEnabled(rows[0].notificationEnabled);
      }
    })();
  }, []);

  const changeTheme = async (value: ThemePreference) => {
    setPreference(value);
    if (settingsId) {
      await db.update(settings).set({ theme: value }).where(eq(settings.id, settingsId));
    }
  };

  const toggleNotifications = async (value: boolean) => {
    setNotificationEnabled(value);
    if (settingsId) {
      await db.update(settings).set({ notificationEnabled: value }).where(eq(settings.id, settingsId));
    }
    if (value) {
      await syncFeeReminders();
    } else {
      await cancelAllReminders();
    }
  };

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
              style={{
                flex: 1, alignItems: 'center', paddingVertical: 12, gap: 4,
                borderRadius: radius.md,
                backgroundColor: active ? colors.primary : colors.surfaceAlt,
                borderWidth: 1, borderColor: active ? colors.primary : colors.border,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#000' : colors.textSecondary }}>{opt.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={[styles.row, { backgroundColor: colors.surfaceAlt, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border }]}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>Daily Due Reminder</Text>
          <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 2 }}>Best-effort notification listing today&apos;s due members</Text>
        </View>
        <Switch value={notificationEnabled} onValueChange={toggleNotifications} trackColor={{ true: colors.primary }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', padding: 14 },
});
