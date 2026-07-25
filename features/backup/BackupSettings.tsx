import { View, Text, TouchableOpacity, Alert, ActivityIndicator, StyleSheet, Modal, FlatList } from 'react-native';
import { useEffect, useRef, useState } from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import { useAppTheme } from '../../constants/theme';
import { db } from '../../db/client';
import { settings } from '../../db/schema';
import { useGoogleAuth, getAccessToken, isGoogleDriveSupported } from './googleAuth';
import { shareBackupLocally, backupToDrive } from './backup';
import { pickBackupFile, applyRestoredBackup, listDriveBackups, downloadDriveBackup, RestoreReconnectError } from './restore';
import { DriveAuthError, DriveBackupFile } from './driveApi';

type PendingAction = 'backup' | 'restore' | null;
type Busy = 'backup' | 'restore' | 'drive-backup' | 'drive-restore' | null;

function friendlyError(e: unknown, fallback: string): string {
  if (e instanceof Error) return e.message || fallback;
  return fallback;
}

export function BackupSettings() {
  const { colors, radius, spacing } = useAppTheme();
  const [lastSynced, setLastSynced] = useState<string | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [driveFiles, setDriveFiles] = useState<DriveBackupFile[] | null>(null);
  const [driveAccessToken, setDriveAccessToken] = useState<string | null>(null);
  const pendingAction = useRef<PendingAction>(null);
  const hasRetried = useRef(false);

  const [request, response, promptAsync] = useGoogleAuth();

  useEffect(() => {
    (async () => {
      const rows = await db.select().from(settings).limit(1);
      setLastSynced(rows[0]?.backupLastSyncedAt ?? null);
    })();
  }, []);

  useEffect(() => {
    const accessToken = getAccessToken(response);
    if (!accessToken || !pendingAction.current) return;

    const action = pendingAction.current;
    pendingAction.current = null;

    if (action === 'backup') {
      runDriveBackup(accessToken);
    } else if (action === 'restore') {
      runDriveList(accessToken);
    }
  }, [response]);

  // Shared handling for an expired/revoked Google session: ask the user to
  // sign in again and automatically retry the same action once. We only
  // retry a single time to avoid looping if something else is wrong.
  const handleAuthExpired = (retryAction: () => void) => {
    setBusy(null);
    if (hasRetried.current) {
      hasRetried.current = false;
      Alert.alert('Still Signed Out', 'Please try again — if this keeps happening, check your internet connection.');
      return;
    }
    hasRetried.current = true;
    Alert.alert('Session Expired', 'Your Google sign-in expired. Please sign in again to continue.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign In', onPress: retryAction },
    ]);
  };

  const runDriveBackup = async (accessToken: string) => {
    setBusy('drive-backup');
    try {
      await backupToDrive(accessToken);
      hasRetried.current = false;
      const rows = await db.select().from(settings).limit(1);
      setLastSynced(rows[0]?.backupLastSyncedAt ?? null);
      Alert.alert('✅ Backed Up to Drive', 'Your database and photos were uploaded to Google Drive.');
    } catch (e) {
      if (e instanceof DriveAuthError) {
        handleAuthExpired(startDriveBackup);
        return;
      }
      Alert.alert('Drive Backup Failed', friendlyError(e, 'Something went wrong while uploading to Google Drive.'));
    } finally {
      setBusy(null);
    }
  };

  const runDriveList = async (accessToken: string) => {
    setBusy('drive-restore');
    try {
      const files = await listDriveBackups(accessToken);
      hasRetried.current = false;
      setDriveAccessToken(accessToken);
      setDriveFiles(files);
    } catch (e) {
      if (e instanceof DriveAuthError) {
        handleAuthExpired(startDriveRestore);
        return;
      }
      Alert.alert('Could Not List Backups', friendlyError(e, 'Something went wrong while reaching Google Drive.'));
    } finally {
      setBusy(null);
    }
  };

  const onBackupNow = async () => {
    setBusy('backup');
    try {
      await shareBackupLocally();
      const rows = await db.select().from(settings).limit(1);
      setLastSynced(rows[0]?.backupLastSyncedAt ?? null);
      Alert.alert('✅ Backup Created', 'Your database and photos were zipped. Choose where to save it in the share sheet (e.g. Google Drive).');
    } catch (e) {
      Alert.alert('Backup Failed', friendlyError(e, 'Something went wrong while creating the backup.'));
    } finally {
      setBusy(null);
    }
  };

  const onRestore = async () => {
    const uri = await pickBackupFile();
    if (!uri) return;
    confirmAndRestore(uri, 'restore');
  };

  const confirmAndRestore = (uri: string, busyKey: Busy) => {
    Alert.alert(
      'Restore Backup',
      'Current Data Replace hoga — this will overwrite all members, payments, and expenses currently on this device. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Yes, Replace', style: 'destructive', onPress: async () => {
            setBusy(busyKey);
            try {
              await applyRestoredBackup(uri);
              Alert.alert('Restore Complete', 'Your data has been restored.');
            } catch (e) {
              if (e instanceof RestoreReconnectError) {
                Alert.alert('Restore Complete', `Your data was restored, but LiftDesk couldn't refresh automatically (${friendlyError(e, 'unknown error')}). Please close and reopen the app.`);
                return;
              }
              Alert.alert('Restore Failed', friendlyError(e, 'Something went wrong while restoring the backup.'));
            } finally {
              setBusy(null);
            }
          },
        },
      ]
    );
  };

  const onSelectDriveFile = async (file: DriveBackupFile) => {
    if (!driveAccessToken) return;
    setDriveFiles(null);
    setBusy('drive-restore');
    try {
      const localUri = await downloadDriveBackup(driveAccessToken, file.id);
      hasRetried.current = false;
      setBusy(null);
      confirmAndRestore(localUri, 'drive-restore');
    } catch (e) {
      setBusy(null);
      if (e instanceof DriveAuthError) {
        handleAuthExpired(startDriveRestore);
        return;
      }
      Alert.alert('Download Failed', friendlyError(e, 'Something went wrong while downloading the backup.'));
    }
  };

  const startDriveBackup = () => {
    pendingAction.current = 'backup';
    promptAsync();
  };

  const startDriveRestore = () => {
    pendingAction.current = 'restore';
    promptAsync();
  };

  const anyBusy = busy !== null;

  return (
    <View style={{ gap: spacing.sm }}>
      {lastSynced && (
        <Text style={{ fontSize: 11, color: colors.textMuted, marginBottom: 4 }}>
          Last backup: {new Date(lastSynced).toLocaleString()}
        </Text>
      )}

      <Row icon="cloud-upload" label="Backup Now (Save/Share File)" busy={busy === 'backup'} disabled={anyBusy} primary onPress={onBackupNow} colors={colors} radius={radius} />
      <Row icon="cloud-download" label="Restore from File" busy={busy === 'restore'} disabled={anyBusy} onPress={onRestore} colors={colors} radius={radius} />

      <View style={[styles.divider, { backgroundColor: colors.border }]} />

      {isGoogleDriveSupported ? (
        <>
          <Row
            icon="backup"
            label="Backup to Google Drive"
            busy={busy === 'drive-backup'}
            disabled={anyBusy || !request}
            primary
            onPress={startDriveBackup}
            colors={colors}
            radius={radius}
          />
          <Row
            icon="restore"
            label="Restore from Google Drive"
            busy={busy === 'drive-restore'}
            disabled={anyBusy || !request}
            onPress={startDriveRestore}
            colors={colors}
            radius={radius}
          />
        </>
      ) : (
        <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center', paddingVertical: 4 }}>
          Google Drive backup is available on Android for now — use &quot;Backup Now&quot; above to save/share a file on this device.
        </Text>
      )}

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
  icon: any; label: string; busy: boolean; disabled: boolean; primary?: boolean; onPress: () => void; colors: any; radius: any;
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
        <ActivityIndicator size="small" color={primary ? '#000' : colors.primary} />
      ) : (
        <MaterialIcons name={icon} size={18} color={primary ? '#000' : colors.primary} />
      )}
      <Text style={{ color: primary ? '#000' : colors.text, fontWeight: '700', fontSize: 14 }}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, justifyContent: 'center' },
  divider: { height: 1, marginVertical: 4 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  modalSheet: { maxHeight: '70%' },
});
