import { zodResolver } from '@hookform/resolvers/zod';
import { eq } from 'drizzle-orm';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { useAppTheme } from '../../constants/theme';
import { db } from '../../db/client';
import { settings } from '../../db/schema';
import { dialogService } from '../dialogs';

const gymInfoSchema = z.object({
  gymName: z.string().min(1, 'Gym Name is required'),
  ownerName: z.string().min(1, 'Owner Name is required'),
  phone: z.string()
    .min(9, 'Phone must be at least 9 digits')
    .max(11, 'Phone cannot exceed 11 digits')
    .regex(/^\d+$/, 'Phone must contain only digits')
    .optional()
    .or(z.literal('')),
  address: z.string().optional(),
  currency: z.string().min(1, 'Currency is required'),
  receiptPrefix: z.string().min(1, 'Receipt prefix is required'),
});

type GymInfoFormData = z.infer<typeof gymInfoSchema>;

export function GymInfoForm() {
  const router = useRouter();
  const { colors, radius, spacing, shadow } = useAppTheme();
  const [loading, setLoading] = useState(true);
  const [settingsId, setSettingsId] = useState<number | null>(null);

  const { control, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<GymInfoFormData>({
    resolver: zodResolver(gymInfoSchema),
    defaultValues: {
      gymName: '',
      ownerName: '',
      phone: '',
      address: '',
      currency: 'PKR',
      receiptPrefix: 'GYM',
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
          phone: data[0].phone || '',
          address: data[0].address || '',
          currency: data[0].currency,
          receiptPrefix: data[0].receiptPrefix,
        });
      }
      setLoading(false);
    }
    loadSettings();
  }, [reset]);

  const onSubmit = async (data: GymInfoFormData) => {
    if (settingsId) {
      await db.update(settings).set({
        gymName: data.gymName,
        ownerName: data.ownerName,
        phone: data.phone || null,
        address: data.address || null,
        currency: data.currency,
        receiptPrefix: data.receiptPrefix,
      }).where(eq(settings.id, settingsId));

      dialogService.success({ title: 'Gym Information Updated', message: 'Your gym details have been saved successfully.' });
      router.back();
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg }} keyboardShouldPersistTaps="handled">
      <View style={[styles.card, { backgroundColor: colors.card, borderRadius: radius.xxl, borderWidth: 1, borderColor: colors.border }, shadow('#000', 0.05, 3)]}>
        
        {/* Basic Information */}
        <Controller control={control} name="gymName"
          render={({ field: { onChange, value } }) => (
            <Input label="Gym Name" placeholder="Gold's Gym" value={value} onChangeText={onChange} error={errors.gymName?.message} />
          )}
        />
        
        <Controller control={control} name="ownerName"
          render={({ field: { onChange, value } }) => (
            <Input label="Owner Name" placeholder="Muhammad Ali" value={value} onChangeText={onChange} error={errors.ownerName?.message} />
          )}
        />
        
        <Controller control={control} name="phone"
          render={({ field: { onChange, value } }) => (
            <Input 
              label="Phone Number (Optional)" 
              placeholder="03001234567" 
              keyboardType="phone-pad" 
              value={value} 
              onChangeText={(text) => onChange(text.replace(/[^0-9]/g, ''))} 
              error={errors.phone?.message}
              maxLength={11}
            />
          )}
        />

        <Controller control={control} name="address"
          render={({ field: { onChange, value } }) => (
            <Input 
              label="Address (Optional)" 
              placeholder="123 Main Street, Lahore" 
              value={value} 
              onChangeText={onChange} 
              multiline
              style={{ height: 80, paddingTop: 14 }}
            />
          )}
        />

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        {/* Business Settings */}
        <Controller control={control} name="currency"
          render={({ field: { onChange, value } }) => (
            <Input label="Currency" placeholder="PKR, USD, EUR" value={value} onChangeText={onChange} error={errors.currency?.message} />
          )}
        />
        
        <Controller control={control} name="receiptPrefix"
          render={({ field: { onChange, value } }) => (
            <Input 
              label="Receipt Prefix" 
              placeholder="GYM" 
              value={value} 
              onChangeText={onChange} 
              error={errors.receiptPrefix?.message} 
              autoCapitalize="characters"
              maxLength={5}
            />
          )}
        />

        <Button title="Save Gym Information" onPress={handleSubmit(onSubmit)} loading={isSubmitting} style={{ marginTop: 12, marginBottom: 12 }} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loadingWrap: { flex: 1, padding: 32, alignItems: 'center', justifyContent: 'center' },
  card: { padding: 20 },
  divider: { height: 1, marginVertical: 20 },
});