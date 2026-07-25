import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { MaterialIcons } from '@expo/vector-icons';
import { useAppTheme } from '../../constants/theme';
import { exportExpensesCsv, exportMembersCsv, exportPaymentsCsv } from '../../utils/exportCsv';
import { BackupSettings } from '../backup/BackupSettings';
import { AppLockSettings } from './AppLockSettings';
import { PreferencesSettings } from './PreferencesSettings';

export function SettingsForm() {
  const router = useRouter();
  const { colors, radius, spacing, shadow } = useAppTheme();
  const [exporting, setExporting] = useState<string | null>(null);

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

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
      
      <SettingsSection icon="storefront" title="Gym Information" colors={colors} radius={radius} spacing={spacing} shadow={shadow}>
        <NavRow 
          icon="edit" 
          label="Update Gym Details" 
          subtitle="Name, contact, address & business info"
          onPress={() => router.push('/gym-info')} 
          colors={colors} 
          radius={radius} 
        />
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

function NavRow({ icon, label, subtitle, onPress, colors, radius }: { icon: any; label: string; subtitle?: string; onPress: () => void; colors: any; radius: any }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: radius.lg, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}
    >
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: `${colors.primary}15`, alignItems: 'center', justifyContent: 'center' }}>
        <MaterialIcons name={icon} size={20} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>{label}</Text>
        {subtitle && <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>{subtitle}</Text>}
      </View>
      <MaterialIcons name="chevron-right" size={20} color={colors.primary} />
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
  sectionCard: {},
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  sectionIconBadge: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { fontSize: 15, fontWeight: '800' },
});
