import * as FileSystem from 'expo-file-system/legacy';
import * as DocumentPicker from 'expo-document-picker';
import * as SQLite from 'expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import JSZip from 'jszip';
import { db, reconnectDb, refreshDatabase } from '../../db/client';
import migrations from '../../drizzle/migrations';
import { PHOTOS_DIR } from '../../utils/imagePicker';
import { listBackupFiles, downloadBackupFile } from './driveApi';
import type { DriveBackupFile } from './driveApi';

const DB_PATH = `${FileSystem.documentDirectory}SQLite/liftdesk-v2.db`;
const VALIDATE_DB_FILENAME = 'liftdesk-restore-check.db';
const TEMP_PHOTOS_DIR = `${FileSystem.documentDirectory}photos-restore-staging/`;
const SQLITE_MAGIC = 'SQLite format 3';
const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

// Tables a genuine LiftDesk database must have. Used to reject a
// valid-but-unrelated SQLite file (e.g. from a different app) that would
// otherwise pass the magic-header check and only fail later, after the
// user's real database has already been overwritten.
const EXPECTED_TABLES = ['members', 'payments', 'expenses', 'settings', 'freezes', 'expense_categories', 'activity_logs'];

export type { DriveBackupFile };

// Thrown only after the restored files are already safely written to disk —
// the restore itself succeeded, but bringing the live connection up to date
// in this same session failed for some reason. Callers should tell the user
// their data IS restored and a manual app restart will finish applying it,
// rather than reporting the restore as failed.
export class RestoreReconnectError extends Error {}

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

// Opens the candidate database in a throwaway file and checks it actually
// has LiftDesk's tables, not just a valid SQLite header. Always cleans up
// the temp file, even on failure.
async function assertIsLiftDeskDatabase(dbBase64: string): Promise<void> {
  const validatePath = `${FileSystem.documentDirectory}SQLite/${VALIDATE_DB_FILENAME}`;
  await FileSystem.makeDirectoryAsync(`${FileSystem.documentDirectory}SQLite`, { intermediates: true }).catch(() => {});
  await FileSystem.writeAsStringAsync(validatePath, dbBase64, { encoding: FileSystem.EncodingType.Base64 });
  try {
    const checkDb = SQLite.openDatabaseSync(VALIDATE_DB_FILENAME);
    try {
      const placeholders = EXPECTED_TABLES.map(() => '?').join(',');
      const rows = checkDb.getAllSync<{ name: string }>(
        `SELECT name FROM sqlite_master WHERE type='table' AND name IN (${placeholders})`,
        EXPECTED_TABLES
      );
      if (rows.length < EXPECTED_TABLES.length) {
        throw new Error('Backup file does not contain a LiftDesk database — is this a valid LiftDesk backup?');
      }
    } finally {
      checkDb.closeSync();
    }
  } finally {
    await FileSystem.deleteAsync(validatePath, { idempotent: true });
  }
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
// downloaded from Drive). Caller is responsible for confirming with the
// user before calling this — it overwrites all current data.
//
// Everything that can fail (unzip, header check, table check, extracting
// every photo) happens against temp files/locations BEFORE either the live
// database or the live photos directory is touched, so an interruption
// partway through (app killed, crash) leaves the current data untouched
// rather than in a half-replaced state.
//
// After the file is swapped in, this reconnects expo-sqlite to the new file
// and re-runs any pending migrations immediately — a backup taken by an
// older version of the app can restore a database that's behind on schema
// (e.g. still storing money as float rupees instead of integer paisa), and
// without this step every amount would silently read 100x too small under
// the current code's assumptions until the user happened to fully kill and
// reopen the app (simply backgrounding/foregrounding it does not reopen the
// SQLite connection or re-run migrations).
export async function applyRestoredBackup(zipUri: string): Promise<void> {
  const zipBase64 = await FileSystem.readAsStringAsync(zipUri, { encoding: FileSystem.EncodingType.Base64 });
  const zip = await JSZip.loadAsync(zipBase64, { base64: true });

  const dbEntry = zip.file('liftdesk.db');
  if (!dbEntry) throw new Error('Backup file is missing the database — is this a valid LiftDesk backup?');
  const dbBase64 = await dbEntry.async('base64');

  const header = decodeBase64Prefix(dbBase64, SQLITE_MAGIC.length);
  if (header !== SQLITE_MAGIC) {
    throw new Error('Backup file does not contain a valid database — is this a valid LiftDesk backup?');
  }
  await assertIsLiftDeskDatabase(dbBase64);

  // Stage every photo into a scratch directory first — nothing under the
  // live PHOTOS_DIR is touched until every photo has been written
  // successfully.
  await FileSystem.deleteAsync(TEMP_PHOTOS_DIR, { idempotent: true });
  await FileSystem.makeDirectoryAsync(TEMP_PHOTOS_DIR, { intermediates: true });

  const photoEntries = zip.folder('photos');
  if (photoEntries) {
    const files = Object.keys(zip.files).filter((name) => name.startsWith('photos/') && !zip.files[name].dir);
    for (const name of files) {
      const filename = sanitizePhotoFilename(name);
      const content = await zip.files[name].async('base64');
      await FileSystem.writeAsStringAsync(`${TEMP_PHOTOS_DIR}${filename}`, content, { encoding: FileSystem.EncodingType.Base64 });
    }
  }

  // Both remaining steps are single filesystem calls (no per-item loop left
  // to interrupt) — this is as close to atomic as expo-file-system allows.
  await FileSystem.writeAsStringAsync(DB_PATH, dbBase64, { encoding: FileSystem.EncodingType.Base64 });
  await FileSystem.deleteAsync(PHOTOS_DIR, { idempotent: true });
  await FileSystem.moveAsync({ from: TEMP_PHOTOS_DIR, to: PHOTOS_DIR });

  // Reopen the SQLite connection against the file we just wrote (the old
  // connection is still pointing at the pre-restore file's cached state),
  // then bring it up to the current schema. Not logged via `logActivity`:
  // that would run against the connection before it's been reconnected.
  //
  // The restored files are already safely on disk at this point — if
  // reconnecting or migrating fails for some reason, that's a distinct,
  // less severe problem than the restore itself failing, so it's reported
  // separately (a manual app restart will finish the job).
  try {
    reconnectDb();
    await migrate(db, migrations);
    refreshDatabase();
  } catch (error) {
    throw new RestoreReconnectError(
      error instanceof Error ? error.message : 'Could not refresh the app with the restored data.'
    );
  }
}
