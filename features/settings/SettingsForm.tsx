import { View, Text } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { db } from '../../db/client';
import { settings } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { useEffect, useState } from 'react';

const settingsSchema = z.object({
  gymName: z.string().min(1, 'Gym Name is required'),
  ownerName: z.string().min(1, 'Owner Name is required'),
  currency: z.string().min(1, 'Currency is required'),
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
        });
      }
      setLoading(false);
    }
    loadSettings();
  }, [reset]);

  const onSubmit = async (data: SettingsFormData) => {
    if (settingsId) {
      await db.update(settings).set(data).where(eq(settings.id, settingsId));
      alert('Settings updated!');
    }
  };

  if (loading) return <Text className="text-text">Loading...</Text>;

  return (
    <View className="space-y-4">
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

      <Button title="Save Settings" onPress={handleSubmit(onSubmit)} loading={isSubmitting} className="mt-4" />
    </View>
  );
}
