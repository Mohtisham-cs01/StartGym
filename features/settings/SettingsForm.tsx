import { useRouter } from 'expo-router';
// Disabled for MVP - Reserved for Future Version: useState used by runExport
// import { useState } from 'react';
import { ScrollView, Text } from 'react-native';

import { SettingItem, SettingSection } from '../../components/settings';
import { useAppTheme } from '../../constants/theme';
// Disabled for MVP - Reserved for Future Version: CSV export imports
// import { exportExpensesCsv, exportMembersCsv, exportPaymentsCsv } from '../../utils/exportCsv';
import { BackupSettings } from '../backup/BackupSettings';
// Disabled for MVP - Reserved for Future Version: dialogService used by runExport
// import { dialogService } from '../dialogs';
import { AppLockSettings } from './AppLockSettings';
import { BulkFeeSettings } from './BulkFeeSettings';
// Disabled for MVP - Reserved for Future Version: Preferences
// import { PreferencesSettings } from './PreferencesSettings';

// Disabled for MVP - Reserved for Future Version: ExportKey type, exporting state, runExport function
// type ExportKey = 'members' | 'payments' | 'expenses';

export function SettingsForm() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  // const [exporting, setExporting] = useState<ExportKey | null>(null);

  // const runExport = async (key: ExportKey, fn: () => Promise<unknown>) => {
  //   setExporting(key);
  //   try { await fn(); }
  //   catch (e) { dialogService.error({ title: 'Export Failed', message: e instanceof Error ? e.message : 'Something went wrong while exporting.' }); }
  //   finally { setExporting(null); }
  // };

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>

      {/* Business Info */}
      <Text style={{ fontSize: 11, fontWeight: '800', letterSpacing: 0.8, color: colors.textSecondary, marginLeft: 4, marginBottom: spacing.sm, marginTop: spacing.xs }}>
        BUSINESS
      </Text>
      <SettingSection icon="storefront" title="Gym Information">
        <SettingItem
          icon="edit"
          label="Update Gym Details"
          subtitle="Name, contact, address & business info"
          onPress={() => router.push('/gym-info')}
        />
      </SettingSection>

      {/* App Configuration */}
      <Text style={{ fontSize: 11, fontWeight: '800', letterSpacing: 0.8, color: colors.textSecondary, marginLeft: 4, marginBottom: spacing.sm, marginTop: spacing.md }}>
        APP SETTINGS
      </Text>
      {/* Disabled for MVP - Reserved for Future Version: Preferences / Theme */}
      {/*
      <SettingSection icon="tune" title="Preferences">
        <PreferencesSettings />
      </SettingSection>
      */}

      <SettingSection icon="payments" title="Fee Management">
        <BulkFeeSettings />
      </SettingSection>

      {/* Security */}
      <Text style={{ fontSize: 11, fontWeight: '800', letterSpacing: 0.8, color: colors.textSecondary, marginLeft: 4, marginBottom: spacing.sm, marginTop: spacing.md }}>
        SECURITY
      </Text>
      <SettingSection icon="lock" title="App Lock">
        <AppLockSettings />
      </SettingSection>

      {/* Data Management */}
      <Text style={{ fontSize: 11, fontWeight: '800', letterSpacing: 0.8, color: colors.textSecondary, marginLeft: 4, marginBottom: spacing.sm, marginTop: spacing.md }}>
        DATA MANAGEMENT
      </Text>
      <SettingSection icon="backup" title="Backup & Restore">
        <BackupSettings />
      </SettingSection>

      {/* Disabled for MVP - Reserved for Future Version: Expense Categories & Activity Log */}
      {/*
      <SettingSection icon="folder" title="Data">
        <SettingItem icon="category" label="Manage Expense Categories" onPress={() => router.push('/manage-categories')} />
        <SettingItem icon="history" label="View Activity Log" onPress={() => router.push('/activity-log')} />
      </SettingSection>
      */}

      {/* Disabled for MVP - Reserved for Future Version: CSV Export */}
      {/*
      <SettingSection icon="file-download" title="Export Data">
        <SettingItem
          icon="file-download"
          label="Export Members (CSV)"
          busy={exporting === 'members'}
          onPress={() => runExport('members', exportMembersCsv)}
          showChevron={false}
        />
        <SettingItem
          icon="file-download"
          label="Export Payments (CSV)"
          busy={exporting === 'payments'}
          onPress={() => runExport('payments', exportPaymentsCsv)}
          showChevron={false}
        />
        <SettingItem
          icon="file-download"
          label="Export Expenses (CSV)"
          busy={exporting === 'expenses'}
          onPress={() => runExport('expenses', exportExpensesCsv)}
          showChevron={false}
        />
        <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: spacing.xs }}>
          CSV files open directly in Excel, Google Sheets, and Numbers.
        </Text>
      </SettingSection>
      */}

      <Text style={{ fontSize: 11, color: colors.textMuted, textAlign: 'center', marginTop: spacing.xl, marginBottom: spacing.sm }}>
        LiftDesk v1.0.0
      </Text>
    </ScrollView>
  );
}
