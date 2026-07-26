import { MaterialIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useAppTheme } from '../../constants/theme';
import type { AppTheme } from '../../constants/theme';
import { db } from '../../db/client';
import { settings } from '../../db/schema';
import { dialogService } from '../dialogs';
import * as BackupService from './BackupService';
import * as GoogleAuthService from './GoogleAuthService';
import * as RestoreService from './RestoreService';
import { GoogleAuthError } from './GoogleAuthService';
import type { DriveBackupFile } from './GoogleDriveService';

// Thin presentational layer only — every actual decision (whether a session
// is valid, whether to update-in-place vs. create, what message to show for
// which failure) lives in GoogleAuthService/BackupService/RestoreService.
// This component just renders their state and calls their functions.
type Busy = 'connect' | 'disconnect' | 'backup' | 'restore' | null;

function friendlyError(e: unknown, fallback: string): string {
  return e instanceof Error && e.message ? e.message : fallback;
}

const AUTO_BACKUP_INTERVAL_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

// "Today 8:42 PM" / "Yesterday 8:42 PM" / "12 Jul 2026" — matches how the
// rest of the app formats recent-vs-older dates, more scannable than a full
// timestamp for something checked often.
function formatRelativeMoment(iso: string): string {
  const date = new Date(iso);
  const time = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dayDiff = Math.round((startOfDay(new Date()) - startOfDay(date)) / DAY_MS);
  if (dayDiff === 0) return `Today ${time}`;
  if (dayDiff === 1) return `Yesterday ${time}`;
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function nextAutoBackupLabel(lastSyncedIso: string | null): string {
  if (!lastSyncedIso) return 'Due now';
  const dueAt = new Date(lastSyncedIso).getTime() + AUTO_BACKUP_INTERVAL_DAYS * DAY_MS;
  const msRemaining = dueAt - Date.now();
  if (msRemaining <= 0) return 'Due now';
  const daysRemaining = Math.ceil(msRemaining / DAY_MS);
  return `${daysRemaining} day${daysRemaining === 1 ? '' : 's'} remaining`;
}

export function BackupSettings() {
  const { colors, radius, spacing } = useAppTheme();
  const [connected, setConnected] = useState<boolean | null>(null);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [lastSynced, setLastSynced] = useState<string | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [driveFiles, setDriveFiles] = useState<DriveBackupFile[] | null>(null);

  const refreshStatus = async () => {
    const isConnected = await GoogleAuthService.isConnected();
    setConnected(isConnected);
    setAccountEmail(isConnected ? (await GoogleAuthService.getAccountInfo()).email : null);
    const rows = await db.select().from(settings).limit(1);
    setLastSynced(rows[0]?.backupLastSyncedAt ?? null);
  };

  useEffect(() => {
    refreshStatus();
  }, []);

  const onConnect = async () => {
    setBusy('connect');
    try {
      await GoogleAuthService.connect();
      await refreshStatus();
      dialogService.success({ title: 'Connected', message: 'Google Drive is connected. Backups will now upload automatically.' });
    } catch (e) {
      dialogService.error({ title: 'Connection Failed', message: friendlyError(e, 'Something went wrong while connecting to Google.') });
    } finally {
      setBusy(null);
    }
  };

  const onDisconnect = async () => {
    const confirmed = await dialogService.confirm({
      title: 'Disconnect Google Drive',
      message: "You'll need to sign in again to back up or restore from Google Drive.",
      confirmText: 'Disconnect',
      destructive: true,
    });
    if (!confirmed) return;

    setBusy('disconnect');
    try {
      await GoogleAuthService.disconnect();
      await refreshStatus();
    } catch (e) {
      dialogService.error({ title: 'Error', message: friendlyError(e, 'Something went wrong while disconnecting.') });
    } finally {
      setBusy(null);
    }
  };

  const onBackupNow = async () => {
    setBusy('backup');
    try {
      await BackupService.backupToDrive({ interactive: true });
      await refreshStatus();
    } finally {
      setBusy(null);
    }
  };

  const onBackupLocally = async () => {
    setBusy('backup');
    try {
      await BackupService.shareBackupLocally();
      await refreshStatus();
    } finally {
      setBusy(null);
    }
  };

  const onRestoreFromDrive = async () => {
    setBusy('restore');
    try {
      const files = await RestoreService.listDriveBackups();
      setDriveFiles(files);
    } catch (e) {
      if (e instanceof GoogleAuthError) {
        const reconnect = await dialogService.confirm({
          title: 'Session Expired',
          message: 'Your Google sign-in expired. Reconnect to see your backups?',
          confirmText: 'Reconnect',
        });
        if (reconnect) {
          try {
            await GoogleAuthService.connect();
            await refreshStatus();
            const files = await RestoreService.listDriveBackups();
            setDriveFiles(files);
          } catch (connectError) {
            dialogService.error({ title: 'Connection Failed', message: friendlyError(connectError, 'Could not connect to Google.') });
          }
        }
      } else {
        dialogService.error({ title: 'Could Not List Backups', message: friendlyError(e, 'Something went wrong while reaching Google Drive.') });
      }
    } finally {
      setBusy(null);
    }
  };

  const onSelectDriveFile = async (file: DriveBackupFile) => {
    setDriveFiles(null);
    setBusy('restore');
    try {
      await RestoreService.restoreFromDrive(file);
    } finally {
      setBusy(null);
    }
  };

  const onRestoreFromFile = async () => {
    setBusy('restore');
    try {
      await RestoreService.restoreFromLocalFile();
    } finally {
      setBusy(null);
    }
  };

  const anyBusy = busy !== null;

  return (
    <View style={{ gap: spacing.sm }}>
      {lastSynced && !connected && (
        <Text style={{ fontSize: 11, color: colors.textMuted, marginBottom: 4 }}>
          Last backup: {new Date(lastSynced).toLocaleString()}
        </Text>
      )}

      {/* Google Drive status */}
      {GoogleAuthService.isGoogleDriveSupported ? (
        <>
          <View style={[styles.statusRow, { backgroundColor: colors.surfaceContainerLow, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border }]}>
            <MaterialIcons
              name={connected ? 'cloud-done' : 'cloud-off'}
              size={20}
              color={connected ? colors.success : colors.textMuted}
            />
            <Text style={{ color: connected ? colors.success : colors.textMuted, fontWeight: '700', fontSize: 13 }}>
              {connected === null ? 'Checking…' : connected ? 'Connected to Google Drive' : 'Not Connected'}
            </Text>
          </View>

          {connected === false && (
            <Row icon="link" label="Connect Google Drive" busy={busy === 'connect'} disabled={anyBusy} primary onPress={onConnect} colors={colors} radius={radius} />
          )}

          {connected === true && (
            <>
              <View style={[styles.detailsCard, { backgroundColor: colors.surfaceContainerLow, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border }]}>
                {accountEmail && <DetailRow label="Account" value={accountEmail} colors={colors} />}
                <DetailRow label="Last Backup" value={lastSynced ? formatRelativeMoment(lastSynced) : 'Never'} colors={colors} />
                <DetailRow label="Next Auto Backup" value={nextAutoBackupLabel(lastSynced)} colors={colors} last />
              </View>
              <Row icon="backup" label="Backup Now" busy={busy === 'backup'} disabled={anyBusy} primary onPress={onBackupNow} colors={colors} radius={radius} />
              <Row icon="restore" label="Restore Backup" busy={busy === 'restore'} disabled={anyBusy} onPress={onRestoreFromDrive} colors={colors} radius={radius} />
              <Row icon="link-off" label="Disconnect Google Drive" busy={busy === 'disconnect'} disabled={anyBusy} onPress={onDisconnect} colors={colors} radius={radius} />
            </>
          )}

          <View style={[styles.divider, { backgroundColor: colors.border }]} />
        </>
      ) : (
        <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center', paddingVertical: 4 }}>
          Google Drive backup is available on Android for now — use the options below to save/share a file on this device.
        </Text>
      )}

      <Row icon="ios-share" label="Backup Now (Save/Share File)" busy={busy === 'backup'} disabled={anyBusy} onPress={onBackupLocally} colors={colors} radius={radius} />
      <Row icon="folder-open" label="Restore from File" busy={busy === 'restore'} disabled={anyBusy} onPress={onRestoreFromFile} colors={colors} radius={radius} />

      <Modal visible={!!driveFiles} transparent animationType="slide" onRequestClose={() => setDriveFiles(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { backgroundColor: colors.card, borderRadius: radius.xxl }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.xl, paddingTop: spacing.xl, paddingBottom: spacing.lg }}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>Drive Backups</Text>
              <TouchableOpacity onPress={() => setDriveFiles(null)} accessibilityRole="button" accessibilityLabel="Close">
                <MaterialIcons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            {driveFiles && driveFiles.length === 0 ? (
              <Text style={{ textAlign: 'center', color: colors.textMuted, paddingBottom: spacing.xl }}>No backups found in Drive yet.</Text>
            ) : (
              <FlatList
                data={driveFiles ?? []}
                keyExtractor={(item) => item.id}
                contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl }}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    onPress={() => onSelectDriveFile(item)}
                    style={{ flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: radius.lg, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.sm }}
                  >
                    <MaterialIcons name="folder-zip" size={20} color={colors.primary} style={{ marginRight: spacing.md }} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>{item.name}</Text>
                      <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 2 }}>{new Date(item.modifiedTime).toLocaleString()}</Text>
                    </View>
                  </TouchableOpacity>
                )}
              />
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

function Row({
  icon, label, busy, disabled, primary, onPress, colors, radius,
}: {
  icon: keyof typeof MaterialIcons.glyphMap; label: string; busy: boolean; disabled: boolean; primary?: boolean; onPress: () => void;
  colors: AppTheme['colors']; radius: AppTheme['radius'];
}) {
  return (
    <TouchableOpacity
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.row,
        { borderRadius: radius.lg, opacity: disabled && !busy ? 0.5 : 1 },
        primary ? { backgroundColor: colors.primary } : { backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border },
      ]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={primary ? colors.onPrimary : colors.primary} />
      ) : (
        <MaterialIcons name={icon} size={18} color={primary ? colors.onPrimary : colors.primary} />
      )}
      <Text style={{ color: primary ? colors.onPrimary : colors.text, fontWeight: '700', fontSize: 14 }}>{label}</Text>
    </TouchableOpacity>
  );
}

function DetailRow({ label, value, colors, last }: { label: string; value: string; colors: AppTheme['colors']; last?: boolean }) {
  return (
    <View style={[styles.detailRow, !last && { borderBottomWidth: 1, borderBottomColor: colors.border }]}>
      <Text style={{ color: colors.textMuted, fontSize: 12 }}>{label}</Text>
      <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, justifyContent: 'center' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, marginBottom: 4 },
  detailsCard: { paddingHorizontal: 14, marginBottom: 4 },
  detailRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 },
  divider: { height: 1, marginVertical: 4 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modalSheet: { maxHeight: '70%' },
});
