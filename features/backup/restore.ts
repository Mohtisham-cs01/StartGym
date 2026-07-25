import * as FileSystem from 'expo-file-system/legacy';
import * as DocumentPicker from 'expo-document-picker';
import JSZip from 'jszip';
import { PHOTOS_DIR } from '../../utils/imagePicker';
import { listBackupFiles, downloadBackupFile } from './driveApi';
import type { DriveBackupFile } from './driveApi';

const DB_PATH = `${FileSystem.documentDirectory}SQLite/liftdesk-v2.db`;
const SQLITE_MAGIC = 'SQLite format 3';
const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export type { DriveBackupFile };

// Rejects zip entry names that could escape PHOTOS_DIR (path traversal via
// "..", a leading slash, or a nested directory) — only a bare filename is
// ever written to disk.
function sanitizePhotoFilename(zipEntryName: string): string {
  const base = zipEntryName.replace('photos/', '');
  if (!base || base.includes('/') || base.includes('\\') || base.includes('..')) {
    throw new Error(`Backup contains an invalid file entry: ${zipEntryName}`);
  }
  return base;
}

// Decodes just the first `byteLength` bytes of a base64 string, without
// pulling in a Buffer/atob polyfill — used to sniff the SQLite file header
// before we commit to overwriting the live database.
function decodeBase64Prefix(base64: string, byteLength: number): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < base64.length && output.length < byteLength; i++) {
    const idx = BASE64_CHARS.indexOf(base64[i]);
    if (idx === -1) continue;
    value = (value << 6) | idx;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      output += String.fromCharCode((value >> bits) & 0xff);
    }
  }
  return output;
}

// Lets the user pick a previously-created backup zip from local storage.
export async function pickBackupFile(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: ['application/zip', 'application/x-zip-compressed'] });
  if (result.canceled) return null;
  return result.assets[0].uri;
}

// Lists backups previously uploaded to Google Drive by this app.
export async function listDriveBackups(accessToken: string): Promise<DriveBackupFile[]> {
  return listBackupFiles(accessToken);
}

// Downloads a Drive backup to local storage so it can be restored.
export async function downloadDriveBackup(accessToken: string, fileId: string): Promise<string> {
  return downloadBackupFile(accessToken, fileId);
}

// Restores the database file and photos from a backup zip (local or
// downloaded from Drive). expo-sqlite keeps an open handle to the database,
// so the app must be restarted after this completes for the restored data
// to take effect. Caller is responsible for confirming with the user before
// calling this — it overwrites all current data.
export async function applyRestoredBackup(zipUri: string): Promise<void> {
  const zipBase64 = await FileSystem.readAsStringAsync(zipUri, { encoding: FileSystem.EncodingType.Base64 });
  const zip = await JSZip.loadAsync(zipBase64, { base64: true });

  const dbEntry = zip.file('liftdesk.db');
  if (!dbEntry) throw new Error('Backup file is missing the database — is this a valid LiftDesk backup?');
  const dbBase64 = await dbEntry.async('base64');

  // Validate the SQLite header before touching the live DB file, so a
  // corrupted/malicious zip can't silently brick the app on next launch.
  const header = decodeBase64Prefix(dbBase64, SQLITE_MAGIC.length);
  if (header !== SQLITE_MAGIC) {
    throw new Error('Backup file does not contain a valid database — is this a valid LiftDesk backup?');
  }

  await FileSystem.writeAsStringAsync(DB_PATH, dbBase64, { encoding: FileSystem.EncodingType.Base64 });

  await FileSystem.deleteAsync(PHOTOS_DIR, { idempotent: true });
  await FileSystem.makeDirectoryAsync(PHOTOS_DIR, { intermediates: true });

  const photoEntries = zip.folder('photos');
  if (photoEntries) {
    const files = Object.keys(zip.files).filter((name) => name.startsWith('photos/') && !zip.files[name].dir);
    for (const name of files) {
      const filename = sanitizePhotoFilename(name);
      const content = await zip.files[name].async('base64');
      await FileSystem.writeAsStringAsync(`${PHOTOS_DIR}${filename}`, content, { encoding: FileSystem.EncodingType.Base64 });
    }
  }

  // Not logged via `logActivity`: the live db connection points at a file
  // that was just replaced out from under it, so writes through it here are
  // unsafe until the app restarts and reopens the (now restored) database.
}
