import { View, Text, Switch, StyleSheet, Alert, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { db } from '../../db/client';
import { settings } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { useEffect, useState } from 'react';

import { MaterialIcons } from '@expo/vector-icons';
import { useAppTheme } from '../../constants/theme';

const settingsSchema = z.object({
  gymName: z.string().min(1, 'Gym Name is required'),
  ownerName: z.string().min(1, 'Owner Name is required'),
  currency: z.string().min(1, 'Currency is required'),
});

type SettingsFormData = z.infer<typeof settingsSchema>;

export function SettingsForm() {
  const { colors, radius, spacing } = useAppTheme();
  const [loading, setLoading] = useState(true);
  const [settingsId, setSettingsId] = useState<number | null>(null);

  const { control, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<SettingsFormData>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      gymName: '',
      ownerName: '',
      currency: 'PKR',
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
      await db.update(settings).set({
        gymName: data.gymName,
        ownerName: data.ownerName,
        currency: data.currency,
      }).where(eq(settings.id, settingsId));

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
            placeholder="e.g. PKR, USD, INR"
            value={value}
            onChangeText={onChange}
            error={errors.currency?.message}
          />
        )}
      />

      <Button 
        title="Save Settings" 
        onPress={handleSubmit(onSubmit)} 
        loading={isSubmitting} 
        style={{ marginTop: spacing.xl, marginBottom: spacing.xl }} 
      />

      {/* App Info Section */}
      <SectionLabel icon="info" text="App Information" color={colors.textSecondary} />
      
      <View style={[styles.infoCard, { backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderRadius: radius.lg }]}>
        <Text style={[styles.infoText, { color: colors.textSecondary }]}>
          LiftDesk v1.0.0{'\n'}
          Built for efficient gym management{'\n'}
          © 2026 LiftDesk
        </Text>
      </View>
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
  sectionLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12, marginTop: 20 },
  sectionLabelText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  
  infoCard: {
    padding: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
  infoText: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
});
