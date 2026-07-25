import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import JSZip from 'jszip';
import { db } from '../../db/client';
import { settings } from '../../db/schema';
import { eq } from 'drizzle-orm';
import { logActivity } from '../../db/activityLog';
import { PHOTOS_DIR } from '../../utils/imagePicker';

const DB_PATH = `${FileSystem.documentDirectory}SQLite/liftdesk-v2.db`;

async function listPhotoFiles(): Promise<string[]> {
  const info = await FileSystem.getInfoAsync(PHOTOS_DIR);
  if (!info.exists) return [];
  return FileSystem.readDirectoryAsync(PHOTOS_DIR);
}

// Zips the SQLite database plus every member photo into a local file and
// marks backupLastSyncedAt. Shared by the local-share and Google Drive
// upload flows so the zip-building logic only lives in one place.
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

// Builds the backup zip and hands it to the OS share sheet (WhatsApp,
// Files, manually picking Google Drive, etc).
export async function createBackup(): Promise<string> {
  const zipPath = await buildBackupZip();

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(zipPath, { mimeType: 'application/zip', dialogTitle: 'Save LiftDesk Backup' });
  }

  return zipPath;
}

// Lets the user pick a previously-created backup zip. Caller is responsible
// for showing a "this will replace current data" confirmation before calling
// applyRestoredBackup with the result.
export async function pickBackupFile(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: ['application/zip', 'application/x-zip-compressed'] });
  if (result.canceled) return null;
  return result.assets[0].uri;
}

// Restores the database file and photos from a backup zip. expo-sqlite keeps
// an open handle to the database, so the app must be restarted after this
// completes for the restored data to take effect.
export async function applyRestoredBackup(zipUri: string): Promise<void> {
  const zipBase64 = await FileSystem.readAsStringAsync(zipUri, { encoding: FileSystem.EncodingType.Base64 });
  const zip = await JSZip.loadAsync(zipBase64, { base64: true });

  const dbEntry = zip.file('liftdesk.db');
  if (!dbEntry) throw new Error('Backup file is missing the database — is this a valid LiftDesk backup?');
  const dbBase64 = await dbEntry.async('base64');
  await FileSystem.writeAsStringAsync(DB_PATH, dbBase64, { encoding: FileSystem.EncodingType.Base64 });

  await FileSystem.deleteAsync(PHOTOS_DIR, { idempotent: true });
  await FileSystem.makeDirectoryAsync(PHOTOS_DIR, { intermediates: true });

  const photoEntries = zip.folder('photos');
  if (photoEntries) {
    const files = Object.keys(zip.files).filter((name) => name.startsWith('photos/') && !zip.files[name].dir);
    for (const name of files) {
      const content = await zip.files[name].async('base64');
      const filename = name.replace('photos/', '');
      await FileSystem.writeAsStringAsync(`${PHOTOS_DIR}${filename}`, content, { encoding: FileSystem.EncodingType.Base64 });
    }
  }

  // Not logged via `logActivity`: the live db connection points at a file
  // that was just replaced out from under it, so writes through it here are
  // unsafe until the app restarts and reopens the (now restored) database.
}
