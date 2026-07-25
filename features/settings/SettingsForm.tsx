import { View, Text, StyleSheet, Alert, ActivityIndicator, TouchableOpacity, ScrollView } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { db } from '../../db/client';
import { settings } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';

import { MaterialIcons } from '@expo/vector-icons';
import { useAppTheme } from '../../constants/theme';
import { exportMembersCsv, exportPaymentsCsv, exportExpensesCsv } from '../../utils/exportCsv';
import { AppLockSettings } from './AppLockSettings';
import { PreferencesSettings } from './PreferencesSettings';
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
  const router = useRouter();
  const { colors, radius, spacing, shadow } = useAppTheme();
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
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
      <SettingsSection icon="storefront" title="Gym Information" colors={colors} radius={radius} spacing={spacing} shadow={shadow}>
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
        <Button title="Save Settings" onPress={handleSubmit(onSubmit)} loading={isSubmitting} style={{ marginTop: 4 }} />
      </SettingsSection>

      <SettingsSection icon="tune" title="Preferences" colors={colors} radius={radius} spacing={spacing} shadow={shadow}>
        <PreferencesSettings />
      </SettingsSection>

      <SettingsSection icon="lock" title="App Lock" colors={colors} radius={radius} spacing={spacing} shadow={shadow}>
        <AppLockSettings />
      </SettingsSection>

      <SettingsSection icon="backup" title="Backup & Restore" colors={colors} radius={radius} spacing={spacing} shadow={shadow}>
        <BackupSettings />
      </SettingsSection>

      <SettingsSection icon="folder" title="Data" colors={colors} radius={radius} spacing={spacing} shadow={shadow}>
        <View style={{ gap: spacing.sm }}>
          <NavRow icon="category" label="Manage Expense Categories" onPress={() => router.push('/manage-categories')} colors={colors} radius={radius} />
          <NavRow icon="history" label="View Activity Log" onPress={() => router.push('/activity-log')} colors={colors} radius={radius} />
        </View>
      </SettingsSection>

      <SettingsSection icon="file-download" title="Export Data" colors={colors} radius={radius} spacing={spacing} shadow={shadow}>
        <View style={{ gap: spacing.sm }}>
          <ExportButton label="Export Members (CSV)" busy={exporting === 'members'} onPress={() => runExport('members', exportMembersCsv)} colors={colors} radius={radius} />
          <ExportButton label="Export Payments (CSV)" busy={exporting === 'payments'} onPress={() => runExport('payments', exportPaymentsCsv)} colors={colors} radius={radius} />
          <ExportButton label="Export Expenses (CSV)" busy={exporting === 'expenses'} onPress={() => runExport('expenses', exportExpensesCsv)} colors={colors} radius={radius} />
        </View>
        <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: spacing.sm }}>
          CSV files open directly in Excel, Google Sheets, and Numbers.
        </Text>
      </SettingsSection>

      <Text style={{ fontSize: 11, color: colors.textMuted, textAlign: 'center', marginTop: spacing.sm }}>
        LiftDesk v1.0.0
      </Text>
    </ScrollView>
  );
}

function SettingsSection({ icon, title, accent, colors, radius, spacing, shadow, children }: { icon: any; title: string; accent?: string; colors: any; radius: any; spacing: any; shadow: any; children: React.ReactNode }) {
  const accentColor = accent ?? colors.primary;
  return (
    <View
      style={[
        styles.sectionCard,
        { backgroundColor: colors.surfaceContainerLow, borderRadius: radius.xxl, padding: spacing.lg, marginBottom: spacing.lg },
        shadow('#000', 0.06, 2),
      ]}
    >
      <View style={styles.sectionHeaderRow}>
        <View style={[styles.sectionIconBadge, { backgroundColor: `${accentColor}18` }]}>
          <MaterialIcons name={icon} size={16} color={accentColor} />
        </View>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

function NavRow({ icon, label, onPress, colors, radius }: { icon: any; label: string; onPress: () => void; colors: any; radius: any }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderRadius: radius.lg, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}
    >
      <MaterialIcons name={icon} size={18} color={colors.primary} />
      <Text style={{ color: colors.text, fontWeight: '600', fontSize: 14, flex: 1 }}>{label}</Text>
      <MaterialIcons name="chevron-right" size={18} color={colors.textMuted} />
    </TouchableOpacity>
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

const styles = StyleSheet.create({
  loadingWrap: { flex: 1, padding: 32, alignItems: 'center', justifyContent: 'center' },
  sectionCard: {},
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  sectionIconBadge: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { fontSize: 15, fontWeight: '800' },
});
