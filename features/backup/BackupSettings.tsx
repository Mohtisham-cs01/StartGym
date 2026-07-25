import { View, Text, TouchableOpacity, Alert, ActivityIndicator, StyleSheet, Modal, FlatList } from 'react-native';
import { useEffect, useRef, useState } from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { useAppTheme } from '../../constants/theme';
import { db } from '../../db/client';
import { settings } from '../../db/schema';
import { createBackup, buildBackupZip, pickBackupFile, applyRestoredBackup } from './BackupLogic';
import { uploadFileToDrive, listDriveBackups, downloadDriveFile, DriveBackupFile } from './googleDrive';

WebBrowser.maybeCompleteAuthSession();

const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive.file'];

type PendingAction = 'backup' | 'restore' | null;
type Busy = 'backup' | 'restore' | 'drive-backup' | 'drive-restore' | null;

export function BackupSettings() {
  const { colors, radius, spacing } = useAppTheme();
  const [lastSynced, setLastSynced] = useState<string | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [driveFiles, setDriveFiles] = useState<DriveBackupFile[] | null>(null);
  const [driveAccessToken, setDriveAccessToken] = useState<string | null>(null);
  const pendingAction = useRef<PendingAction>(null);

  const [request, response, promptAsync] = Google.useAuthRequest(
    {
      androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
      webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
      scopes: DRIVE_SCOPES,
      selectAccount: true,
    },
    { native: 'liftdesk:/oauthredirect' }
  );

  useEffect(() => {
    (async () => {
      const rows = await db.select().from(settings).limit(1);
      setLastSynced(rows[0]?.backupLastSyncedAt ?? null);
    })();
  }, []);

  useEffect(() => {
    const accessToken = response?.type === 'success' ? response.authentication?.accessToken : undefined;
    if (!accessToken || !pendingAction.current) return;

    const action = pendingAction.current;
    pendingAction.current = null;

    if (action === 'backup') {
      runDriveBackup(accessToken);
    } else if (action === 'restore') {
      runDriveList(accessToken);
    }
  }, [response]);

  const runDriveBackup = async (accessToken: string) => {
    setBusy('drive-backup');
    try {
      const zipPath = await buildBackupZip();
      const filename = zipPath.split('/').pop() || `liftdesk-backup-${Date.now()}.zip`;
      await uploadFileToDrive(accessToken, zipPath, filename);
      const rows = await db.select().from(settings).limit(1);
      setLastSynced(rows[0]?.backupLastSyncedAt ?? null);
      Alert.alert('✅ Backed Up to Drive', 'Your database and photos were uploaded to Google Drive.');
    } catch (e) {
      Alert.alert('Drive Backup Failed', e instanceof Error ? e.message : 'Unexpected error');
    } finally {
      setBusy(null);
    }
  };

  const runDriveList = async (accessToken: string) => {
    setBusy('drive-restore');
    try {
      const files = await listDriveBackups(accessToken);
      setDriveAccessToken(accessToken);
      setDriveFiles(files);
    } catch (e) {
      Alert.alert('Could Not List Backups', e instanceof Error ? e.message : 'Unexpected error');
    } finally {
      setBusy(null);
    }
  };

  const onBackupNow = async () => {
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

  const onSelectDriveFile = async (file: DriveBackupFile) => {
    if (!driveAccessToken) return;
    setDriveFiles(null);
    setBusy('drive-restore');
    try {
      const localUri = await downloadDriveFile(driveAccessToken, file.id);
      setBusy(null);
      confirmAndRestore(localUri, 'drive-restore');
    } catch (e) {
      setBusy(null);
      Alert.alert('Download Failed', e instanceof Error ? e.message : 'Unexpected error');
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

      <Modal visible={!!driveFiles} transparent animationType="slide" onRequestClose={() => setDriveFiles(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { backgroundColor: colors.card, borderRadius: radius.xxl }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.xl, paddingTop: spacing.xl, paddingBottom: spacing.lg }}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>Drive Backups</Text>
              <TouchableOpacity onPress={() => setDriveFiles(null)}>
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
                      <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 2 }}>{new Date(item.createdTime).toLocaleString()}</Text>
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
