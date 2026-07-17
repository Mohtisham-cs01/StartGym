import { View, Text, Switch } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { db } from '../../db/client';
import { settings } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { useEffect, useState } from 'react';
import { cancelAllReminders, scheduleDailyReminder } from '../../utils/notifications';

const settingsSchema = z.object({
  gymName: z.string().min(1, 'Gym Name is required'),
  ownerName: z.string().min(1, 'Owner Name is required'),
  currency: z.string().min(1, 'Currency is required'),
  notificationEnabled: z.boolean(),
});

type SettingsFormData = z.infer<typeof settingsSchema>;

export function SettingsForm() {
  const [loading, setLoading] = useState(true);
  const [settingsId, setSettingsId] = useState<number | null>(null);

  const { control, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<SettingsFormData>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      gymName: '',
      ownerName: '',
      currency: 'USD',
      notificationEnabled: true,
    }
  });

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
        scheduleDailyReminder(9, 0);
      } else {
        cancelAllReminders();
      }

      alert('Settings updated!');
    }
  };

  if (loading) return <Text className="text-text">Loading...</Text>;

  return (
    <View className="space-y-4 p-4">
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

      <View className="flex-row justify-between items-center py-4 border-b border-gray-200 dark:border-gray-700">
        <View>
          <Text className="text-lg font-bold text-text">Daily Notifications</Text>
          <Text className="text-sm text-textSecondary">Receive a reminder at 9:00 AM</Text>
        </View>
        <Controller
          control={control}
          name="notificationEnabled"
          render={({ field: { onChange, value } }) => (
            <Switch
              value={value}
              onValueChange={onChange}
              trackColor={{ false: "#D1D5DB", true: "#4F46E5" }}
              thumbColor={value ? "#ffffff" : "#f4f3f4"}
            />
          )}
        />
      </View>

      <Button title="Save Settings" onPress={handleSubmit(onSubmit)} loading={isSubmitting} className="mt-6" />
    </View>
  );
}
