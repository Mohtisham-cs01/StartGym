import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import JSZip from 'jszip';
import { db } from '../../db/client';
import { settings } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { logActivity } from '../../db/activityLog';
import { PHOTOS_DIR } from '../../utils/imagePicker';
import { findBackupFile, createBackupFile, updateBackupFile, BACKUP_FILENAME } from './driveApi';

const DB_PATH = `${FileSystem.documentDirectory}SQLite/liftdesk-v2.db`;

async function listPhotoFiles(): Promise<string[]> {
  const info = await FileSystem.getInfoAsync(PHOTOS_DIR);
  if (!info.exists) return [];
  return FileSystem.readDirectoryAsync(PHOTOS_DIR);
}

// Zips the SQLite database plus every member photo into a local file and
// marks backupLastSyncedAt. Shared by the local-share and Google Drive
// backup flows so the zip-building logic only lives in one place.
export async function buildBackupZip(): Promise<string> {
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

  const rows = await db.select().from(settings).limit(1);
  if (rows[0]) {
    await db.update(settings).set({ backupLastSyncedAt: new Date().toISOString() }).where(eq(settings.id, rows[0].id));
  }
  await logActivity('backup_created', `Backup created with ${photoFiles.length} photo(s)`);

  return zipPath;
}

// Builds the backup zip and hands it to the OS share sheet (WhatsApp, Files,
// manually picking Google Drive, etc) — independent of the Drive API flow.
export async function shareBackupLocally(): Promise<string> {
  const zipPath = await buildBackupZip();
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(zipPath, { mimeType: 'application/zip', dialogTitle: 'Save LiftDesk Backup' });
  }
  return zipPath;
}

// Builds the backup zip and uploads it to Google Drive via the REST API,
// updating the existing `liftdesk-backup.zip` in place if one exists
// instead of creating a duplicate every time.
export async function backupToDrive(accessToken: string): Promise<void> {
  const zipPath = await buildBackupZip();
  const existing = await findBackupFile(accessToken, BACKUP_FILENAME);
  if (existing) {
    await updateBackupFile(accessToken, existing.id, zipPath);
  } else {
    await createBackupFile(accessToken, zipPath, BACKUP_FILENAME);
  }
  await logActivity('backup_created', `Backup ${existing ? 'updated on' : 'uploaded to'} Google Drive`);
}
