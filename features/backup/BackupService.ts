import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import JSZip from 'jszip';
import { eq } from 'drizzle-orm';
import { db } from '../../db/client';
import { settings } from '../../db/schema';
import { logActivity } from '../../db/activityLog';
import { PHOTOS_DIR } from '../../utils/imagePicker';
import { dialogService } from '../dialogs';
import * as GoogleAuthService from './GoogleAuthService';
import { GoogleAuthError } from './GoogleAuthService';
import { upsertBackupFile } from './GoogleDriveService';

// Owns building the backup archive and getting it to its destination (local
// share sheet or Google Drive) — knows nothing about how the Google session
// is obtained (that's entirely GoogleAuthService's job) or how Drive's API
// works (GoogleDriveService's job). UI screens call backupNow()/
// shareBackupLocally() and nothing else; every user-facing message is
// produced here via dialogService so screens stay free of alert/error logic.
const DB_PATH = `${FileSystem.documentDirectory}SQLite/liftdesk-v2.db`;

export type BackupProgressStage = 'zipping' | 'uploading' | 'done';
export type OnBackupProgress = (stage: BackupProgressStage) => void;

async function listPhotoFiles(): Promise<string[]> {
  const info = await FileSystem.getInfoAsync(PHOTOS_DIR);
  if (!info.exists) return [];
  return FileSystem.readDirectoryAsync(PHOTOS_DIR);
}

async function markSynced(): Promise<void> {
  const rows = await db.select().from(settings).limit(1);
  if (rows[0]) {
    await db.update(settings).set({ backupLastSyncedAt: new Date().toISOString() }).where(eq(settings.id, rows[0].id));
  }
}

// Zips the SQLite database plus every member photo into a local file.
// Shared by the local-share and Google Drive backup flows so the
// zip-building logic only lives in one place.
async function buildBackupZip(onProgress?: OnBackupProgress): Promise<{ zipPath: string; photoCount: number }> {
  onProgress?.('zipping');
  const zip = new JSZip();

  const dbBase64 = await FileSystem.readAsStringAsync(DB_PATH, { encoding: FileSystem.EncodingType.Base64 });
  zip.file('liftdesk.db', dbBase64, { base64: true });

  const photoFiles = await listPhotoFiles();
  for (const filename of photoFiles) {
    const content = await FileSystem.readAsStringAsync(`${PHOTOS_DIR}${filename}`, { encoding: FileSystem.EncodingType.Base64 });
    zip.file(`photos/${filename}`, content, { base64: true });
  }

  const zipBase64 = await zip.generateAsync({ type: 'base64' });
  const zipPath = `${FileSystem.documentDirectory}liftdesk-backup-${Date.now()}.zip`;
  await FileSystem.writeAsStringAsync(zipPath, zipBase64, { encoding: FileSystem.EncodingType.Base64 });

  return { zipPath, photoCount: photoFiles.length };
}

// Builds the backup zip and hands it to the OS share sheet (WhatsApp, Files,
// manually picking Google Drive, etc) — independent of the Google Drive
// integration below, and available even when not connected to Google.
export async function shareBackupLocally(): Promise<void> {
  try {
    const { zipPath, photoCount } = await buildBackupZip();
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(zipPath, { mimeType: 'application/zip', dialogTitle: 'Save LiftDesk Backup' });
    }
    await markSynced();
    await logActivity('backup_created', `Backup created with ${photoCount} photo(s)`);
    dialogService.success({ title: 'Backup Created', message: 'Your database and photos were zipped. Choose where to save it in the share sheet (e.g. Google Drive).' });
  } catch (e) {
    dialogService.error({ title: 'Backup Failed', message: e instanceof Error ? e.message : 'Something went wrong while creating the backup.' });
  }
}

// Uploads to Google Drive using the already-connected session — the caller
// never handles a token. If the session has genuinely expired/been revoked,
// prompts to reconnect via the dialog system rather than a silent failure;
// `interactive` controls whether that prompt is shown at all (the 7-day
// automatic check passes false so it never interrupts the user — see
// AutoBackupCheck.tsx).
export async function backupToDrive(options: { interactive?: boolean; onProgress?: OnBackupProgress } = {}): Promise<boolean> {
  const { interactive = true, onProgress } = options;

  if (!(await GoogleAuthService.isConnected())) {
    if (interactive) {
      dialogService.error({ title: 'Not Connected', message: 'Connect Google Drive in Settings before backing up.' });
    }
    return false;
  }

  try {
    const accessToken = await GoogleAuthService.getAccessToken();
    const { zipPath, photoCount } = await buildBackupZip(onProgress);

    onProgress?.('uploading');
    await upsertBackupFile(accessToken, zipPath);

    await markSynced();
    await logActivity('backup_created', `Backup uploaded to Google Drive with ${photoCount} photo(s)`);
    onProgress?.('done');

    if (interactive) {
      dialogService.success({ title: 'Backed Up to Drive', message: 'Your database and photos were uploaded to Google Drive.' });
    }
    return true;
  } catch (e) {
    if (e instanceof GoogleAuthError) {
      if (interactive) {
        const reconnect = await dialogService.confirm({
          title: 'Session Expired',
          message: 'Your Google sign-in expired. Reconnect to continue backing up to Drive?',
          confirmText: 'Reconnect',
        });
        if (reconnect) {
          try {
            await GoogleAuthService.connect();
            return backupToDrive({ interactive, onProgress });
          } catch (connectError) {
            dialogService.error({ title: 'Connection Failed', message: connectError instanceof Error ? connectError.message : 'Could not connect to Google.' });
          }
        }
      }
      return false;
    }

    if (interactive) {
      dialogService.error({
        title: 'Backup Failed',
        message: e instanceof Error ? e.message : 'Something went wrong while uploading to Google Drive.',
      });
    }
    return false;
  }
}
