import { View, Text, Switch, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { db } from '../../db/client';
import { settings } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { useEffect, useState } from 'react';
import { cancelAllReminders, scheduleDailyReminder, syncFeeReminders } from '../../utils/notifications';
import { MaterialIcons } from '@expo/vector-icons';
import { useAppTheme } from '../../constants/theme';

const settingsSchema = z.object({
  gymName: z.string().min(1, 'Gym Name is required'),
  ownerName: z.string().min(1, 'Owner Name is required'),
  currency: z.string().min(1, 'Currency is required'),
  notificationEnabled: z.boolean(),
});

type SettingsFormData = z.infer<typeof settingsSchema>;

export function SettingsForm() {
  const { colors, radius, spacing } = useAppTheme();
  const [loading, setLoading] = useState(true);
  const [settingsId, setSettingsId] = useState<number | null>(null);

  const { control, handleSubmit, reset, watch, formState: { errors, isSubmitting } } = useForm<SettingsFormData>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      gymName: '',
      ownerName: '',
      currency: 'USD',
      notificationEnabled: true,
    }
  });

  const notificationEnabled = watch('notificationEnabled');

  useEffect(() => {
    async function loadSettings() {
      const data = await db.select().from(settings).limit(1);
      if (data.length > 0) {
        setSettingsId(data[0].id);
        reset({
          gymName: data[0].gymName,
          ownerName: data[0].ownerName,
          currency: data[0].currency,
          notificationEnabled: data[0].notificationEnabled,
        });
      }
      setLoading(false);
    }
    loadSettings();
  }, [reset]);

  const onSubmit = async (data: SettingsFormData) => {
    if (settingsId) {
      await db.update(settings).set({
        gymName: data.gymName,
        ownerName: data.ownerName,
        currency: data.currency,
        notificationEnabled: data.notificationEnabled,
      }).where(eq(settings.id, settingsId));

      if (data.notificationEnabled) {
        await scheduleDailyReminder(9, 0);
        await syncFeeReminders();
      } else {
        await cancelAllReminders();
      }

      Alert.alert('✅ Settings Saved', 'Your gym settings have been updated successfully.');
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator color={colors.primary} />
        <Text style={{ color: colors.textSecondary, marginTop: 8, fontSize: 13 }}>Loading settings...</Text>
      </View>
    );
  }

  return (
    <View style={{ padding: spacing.lg }}>
      {/* Gym Info Section */}
      <SectionLabel icon="storefront" text="Gym Information" color={colors.textSecondary} />

      <Controller
        control={control}
        name="gymName"
        render={({ field: { onChange, value } }) => (
          <Input
            label="Gym Name"
            placeholder="Enter gym name"
            value={value}
            onChangeText={onChange}
            error={errors.gymName?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="ownerName"
        render={({ field: { onChange, value } }) => (
          <Input
            label="Owner Name"
            placeholder="Enter owner name"
            value={value}
            onChangeText={onChange}
            error={errors.ownerName?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="currency"
        render={({ field: { onChange, value } }) => (
          <Input
            label="Currency"
            placeholder="e.g. USD, PKR, INR"
            value={value}
            onChangeText={onChange}
            error={errors.currency?.message}
          />
        )}
      />

      {/* Notifications Section */}
      <SectionLabel icon="notifications" text="Notifications" color={colors.textSecondary} />

      <View
        style={[
          styles.notificationRow,
          {
            backgroundColor: colors.surfaceAlt,
            borderRadius: radius.lg,
            borderColor: colors.border,
          },
        ]}
      >
        <View
          style={[
            styles.notificationIcon,
            { backgroundColor: notificationEnabled ? colors.primaryMuted : colors.border, borderRadius: radius.md },
          ]}
        >
          <MaterialIcons
            name={notificationEnabled ? 'notifications-active' : 'notifications-off'}
            size={20}
            color={notificationEnabled ? colors.primary : colors.textMuted}
          />
        </View>
        <View style={{ flex: 1, marginLeft: spacing.md }}>
          <Text style={[styles.notificationTitle, { color: colors.text }]}>Daily Reminders</Text>
          <Text style={[styles.notificationSubtitle, { color: colors.textSecondary }]}>
            Receive a fee reminder at 9:00 AM
          </Text>
        </View>
        <Controller
          control={control}
          name="notificationEnabled"
          render={({ field: { onChange, value } }) => (
            <Switch
              value={value}
              onValueChange={onChange}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          )}
        />
      </View>

      <Button title="Save Settings" onPress={handleSubmit(onSubmit)} loading={isSubmitting} style={{ marginTop: spacing.xl }} />
    </View>
  );
}

function SectionLabel({ icon, text, color }: { icon: any; text: string; color: string }) {
  return (
    <View style={styles.sectionLabelRow}>
      <MaterialIcons name={icon} size={14} color={color} />
      <Text style={[styles.sectionLabelText, { color }]}>{text.toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loadingWrap: { padding: 32, alignItems: 'center', justifyContent: 'center' },
  sectionLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12, marginTop: 4 },
  sectionLabelText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  notificationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderWidth: 1,
    marginBottom: 4,
  },
  notificationIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  notificationTitle: { fontSize: 15, fontWeight: '700' },
  notificationSubtitle: { fontSize: 12, marginTop: 2 },
});
