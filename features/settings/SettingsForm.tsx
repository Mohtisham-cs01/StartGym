import { View, Text, StyleSheet, Alert, ActivityIndicator, TouchableOpacity } from 'react-native';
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
import { exportMembersCsv, exportPaymentsCsv, exportExpensesCsv } from '../../utils/exportCsv';
import { AppLockSettings } from './AppLockSettings';
import { BackupSettings } from '../backup/BackupSettings';

const settingsSchema = z.object({
  gymName: z.string().min(1, 'Gym Name is required'),
  ownerName: z.string().min(1, 'Owner Name is required'),
  phone: z.string().optional(),
  address: z.string().optional(),
  currency: z.string().min(1, 'Currency is required'),
  receiptPrefix: z.string().min(1, 'Receipt prefix is required'),
});

type SettingsFormData = z.infer<typeof settingsSchema>;

export function SettingsForm() {
  const { colors, radius, spacing } = useAppTheme();
  const [loading, setLoading] = useState(true);
  const [settingsId, setSettingsId] = useState<number | null>(null);
  const [exporting, setExporting] = useState<string | null>(null);

  const { control, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<SettingsFormData>({
    resolver: zodResolver(settingsSchema),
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

  const onSubmit = async (data: SettingsFormData) => {
    if (settingsId) {
      await db.update(settings).set({
        gymName: data.gymName,
        ownerName: data.ownerName,
        phone: data.phone || null,
        address: data.address || null,
        currency: data.currency,
        receiptPrefix: data.receiptPrefix,
      }).where(eq(settings.id, settingsId));

      Alert.alert('✅ Settings Saved', 'Your gym settings have been updated successfully.');
    }
  };

  const runExport = async (key: string, fn: () => Promise<any>) => {
    setExporting(key);
    try {
      await fn();
    } catch (e) {
      Alert.alert('Export Failed', e instanceof Error ? e.message : 'Unexpected error');
    } finally {
      setExporting(null);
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
      <SectionLabel icon="storefront" text="Gym Information" color={colors.textSecondary} />

      <Controller control={control} name="gymName"
        render={({ field: { onChange, value } }) => (
          <Input label="Gym Name" placeholder="Enter gym name" value={value} onChangeText={onChange} error={errors.gymName?.message} />
        )}
      />
      <Controller control={control} name="ownerName"
        render={({ field: { onChange, value } }) => (
          <Input label="Owner Name" placeholder="Enter owner name" value={value} onChangeText={onChange} error={errors.ownerName?.message} />
        )}
      />
      <Controller control={control} name="phone"
        render={({ field: { onChange, value } }) => (
          <Input label="Phone (Optional)" placeholder="0300 1234567" keyboardType="phone-pad" value={value} onChangeText={onChange} />
        )}
      />
      <Controller control={control} name="address"
        render={({ field: { onChange, value } }) => (
          <Input label="Address (Optional)" placeholder="Street, City" value={value} onChangeText={onChange} />
        )}
      />
      <Controller control={control} name="currency"
        render={({ field: { onChange, value } }) => (
          <Input label="Currency" placeholder="e.g. PKR, USD, INR" value={value} onChangeText={onChange} error={errors.currency?.message} />
        )}
      />
      <Controller control={control} name="receiptPrefix"
        render={({ field: { onChange, value } }) => (
          <Input label="Receipt Prefix" placeholder="e.g. GYM" value={value} onChangeText={onChange} error={errors.receiptPrefix?.message} autoCapitalize="characters" />
        )}
      />

      <Button
        title="Save Settings"
        onPress={handleSubmit(onSubmit)}
        loading={isSubmitting}
        style={{ marginTop: spacing.xl, marginBottom: spacing.xl }}
      />

      <SectionLabel icon="lock" text="App Lock" color={colors.textSecondary} />
      <AppLockSettings />

      <SectionLabel icon="backup" text="Backup & Restore" color={colors.textSecondary} />
      <BackupSettings />

      <SectionLabel icon="file-download" text="Export Data" color={colors.textSecondary} />
      <View style={{ gap: spacing.sm, marginBottom: spacing.xl }}>
        <ExportButton label="Export Members (CSV)" busy={exporting === 'members'} onPress={() => runExport('members', exportMembersCsv)} colors={colors} radius={radius} />
        <ExportButton label="Export Payments (CSV)" busy={exporting === 'payments'} onPress={() => runExport('payments', exportPaymentsCsv)} colors={colors} radius={radius} />
        <ExportButton label="Export Expenses (CSV)" busy={exporting === 'expenses'} onPress={() => runExport('expenses', exportExpensesCsv)} colors={colors} radius={radius} />
      </View>
      <Text style={{ fontSize: 11, color: colors.textMuted, marginBottom: spacing.xl }}>
        CSV files open directly in Excel, Google Sheets, and Numbers.
      </Text>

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

function ExportButton({ label, busy, onPress, colors, radius }: { label: string; busy: boolean; onPress: () => void; colors: any; radius: any }) {
  return (
    <TouchableOpacity
      disabled={busy}
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderRadius: radius.lg, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}
    >
      {busy ? <ActivityIndicator size="small" color={colors.primary} /> : <MaterialIcons name="file-download" size={18} color={colors.primary} />}
      <Text style={{ color: colors.text, fontWeight: '600', fontSize: 14 }}>{label}</Text>
    </TouchableOpacity>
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
