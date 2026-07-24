import { View, Text, TouchableOpacity, Alert, ActivityIndicator, StyleSheet } from 'react-native';
import { useEffect, useState } from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import { useAppTheme } from '../../constants/theme';
import { db } from '../../db/client';
import { settings } from '../../db/schema';
import { createBackup, pickBackupFile, applyRestoredBackup } from './BackupLogic';

export function BackupSettings() {
  const { colors, radius, spacing } = useAppTheme();
  const [lastSynced, setLastSynced] = useState<string | null>(null);
  const [busy, setBusy] = useState<'backup' | 'restore' | null>(null);

  useEffect(() => {
    (async () => {
      const rows = await db.select().from(settings).limit(1);
      setLastSynced(rows[0]?.backupLastSyncedAt ?? null);
    })();
  }, []);

  const onBackup = async () => {
    setBusy('backup');
    try {
      await createBackup();
      const rows = await db.select().from(settings).limit(1);
      setLastSynced(rows[0]?.backupLastSyncedAt ?? null);
      Alert.alert('✅ Backup Created', 'Your database and photos were zipped. Choose where to save it in the share sheet (e.g. Google Drive).');
    } catch (e) {
      Alert.alert('Backup Failed', e instanceof Error ? e.message : 'Unexpected error');
    } finally {
      setBusy(null);
    }
  };

  const onRestore = async () => {
    const uri = await pickBackupFile();
    if (!uri) return;

    Alert.alert(
      'Restore Backup',
      'Current Data Replace hoga — this will overwrite all members, payments, and expenses currently on this device. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes, Replace', style: 'destructive', onPress: async () => {
            setBusy('restore');
            try {
              await applyRestoredBackup(uri);
              Alert.alert('Restore Complete', 'Please close and reopen LiftDesk for the restored data to take effect.');
            } catch (e) {
              Alert.alert('Restore Failed', e instanceof Error ? e.message : 'Unexpected error');
            } finally {
              setBusy(null);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={{ marginBottom: spacing.xl, gap: spacing.sm }}>
      {lastSynced && (
        <Text style={{ fontSize: 11, color: colors.textMuted, marginBottom: 4 }}>
          Last backup: {new Date(lastSynced).toLocaleString()}
        </Text>
      )}
      <TouchableOpacity
        disabled={busy !== null}
        onPress={onBackup}
        style={[styles.row, { backgroundColor: colors.primary, borderRadius: radius.lg }]}
      >
        {busy === 'backup' ? <ActivityIndicator size="small" color="#000" /> : <MaterialIcons name="cloud-upload" size={18} color="#000" />}
        <Text style={{ color: '#000', fontWeight: '700', fontSize: 14 }}>Backup Now</Text>
      </TouchableOpacity>
      <TouchableOpacity
        disabled={busy !== null}
        onPress={onRestore}
        style={[styles.row, { backgroundColor: colors.surfaceAlt, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border }]}
      >
        {busy === 'restore' ? <ActivityIndicator size="small" color={colors.primary} /> : <MaterialIcons name="cloud-download" size={18} color={colors.primary} />}
        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>Restore from Backup</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, justifyContent: 'center' },
});
