import * as FileSystem from 'expo-file-system/legacy';

// Pure Google Drive REST wrapper — knows nothing about auth (always takes a
// ready-to-use access token from the caller, which should come from
// GoogleAuthService.getAccessToken()) and nothing about what's inside the
// file it's moving. BackupService/RestoreService are the only callers.
const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files';

// The app always keeps this one file up to date instead of creating a new
// upload every time — see BackupService.backupToDrive().
export const BACKUP_FILENAME = 'liftdesk-backup.zip';

export interface DriveBackupFile {
  id: string;
  name: string;
  createdTime: string;
  modifiedTime: string;
  size: string;
}

// Thrown whenever Drive rejects a request with 401 — the access token
// expired or was revoked. Callers should treat this as "reconnect required"
// rather than a generic failure (GoogleAuthService.getAccessToken() already
// catches this at the refresh-token level; this covers the rarer case of an
// access token being revoked mid-session, between one call and the next).
export class DriveAuthError extends Error {
  constructor(message = 'Your Google session has expired. Please connect again.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

async function driveRequest(accessToken: string, url: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${accessToken}`, ...(init?.headers ?? {}) },
  });
  if (response.status === 401) throw new DriveAuthError();
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`Google Drive request failed (${response.status})${body ? `: ${body}` : ''}`);
  }
  return response;
}

// Drive's multipart upload format: a JSON metadata part followed by the
// file content. Content-Transfer-Encoding: base64 tells Drive to decode the
// base64 text back into real binary — this is how we upload a zip without
// needing RN's more complex Blob/FormData plumbing.
function buildMultipartBody(metadata: Record<string, unknown>, base64Data: string, boundary: string): string {
  return (
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/zip\r\n` +
    `Content-Transfer-Encoding: base64\r\n\r\n` +
    `${base64Data}\r\n` +
    `--${boundary}--`
  );
}

// Finds the backup file by exact name (drive.file scope only ever sees files
// this app created, so there's no risk of colliding with the user's own files).
export async function findBackupFile(accessToken: string, filename: string = BACKUP_FILENAME): Promise<DriveBackupFile | null> {
  const params = new URLSearchParams({
    q: `name = '${filename}' and trashed = false`,
    fields: 'files(id,name,createdTime,modifiedTime,size)',
    spaces: 'drive',
  });
  const response = await driveRequest(accessToken, `${DRIVE_FILES_URL}?${params.toString()}`);
  const json = await response.json();
  return json.files?.[0] ?? null;
}

// Creates a new backup file in Drive.
export async function createBackupFile(accessToken: string, localUri: string, filename: string = BACKUP_FILENAME): Promise<string> {
  const base64Data = await FileSystem.readAsStringAsync(localUri, { encoding: FileSystem.EncodingType.Base64 });
  const boundary = `liftdesk-${Date.now()}`;
  const body = buildMultipartBody({ name: filename, mimeType: 'application/zip' }, base64Data, boundary);

  const response = await driveRequest(accessToken, `${DRIVE_UPLOAD_URL}?uploadType=multipart`, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  });
  const json = await response.json();
  return json.id;
}

// Replaces the content of an existing Drive file in place — this is how
// repeat backups avoid piling up duplicates. Uploads and updates always go
// through this pair (findBackupFile then create-or-update), never a raw
// createBackupFile call on its own from outside this module.
export async function updateBackupFile(accessToken: string, fileId: string, localUri: string): Promise<void> {
  const base64Data = await FileSystem.readAsStringAsync(localUri, { encoding: FileSystem.EncodingType.Base64 });
  const boundary = `liftdesk-${Date.now()}`;
  const body = buildMultipartBody({ mimeType: 'application/zip' }, base64Data, boundary);

  await driveRequest(accessToken, `${DRIVE_UPLOAD_URL}/${fileId}?uploadType=multipart`, {
    method: 'PATCH',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  });
}

// Uploads localUri as the single maintained backup file: updates the
// existing Drive file in place if one exists, creates it otherwise. Never
// produces a second file for the same filename — the one entry point
// BackupService should use instead of calling find/create/update itself.
export async function upsertBackupFile(accessToken: string, localUri: string, filename: string = BACKUP_FILENAME): Promise<void> {
  const existing = await findBackupFile(accessToken, filename);
  if (existing) {
    await updateBackupFile(accessToken, existing.id, localUri);
  } else {
    await createBackupFile(accessToken, localUri, filename);
  }
}

// Lists backup files this app created, newest first. Normally resolves to
// at most one entry since backups update in place, but stays robust to any
// older timestamped files left over from before that behavior existed.
export async function listBackupFiles(accessToken: string): Promise<DriveBackupFile[]> {
  const params = new URLSearchParams({
    q: "name contains 'liftdesk-backup' and trashed = false",
    fields: 'files(id,name,createdTime,modifiedTime,size)',
    orderBy: 'modifiedTime desc',
    spaces: 'drive',
  });
  const response = await driveRequest(accessToken, `${DRIVE_FILES_URL}?${params.toString()}`);
  const json = await response.json();
  return json.files ?? [];
}

// Downloads a Drive backup file to local storage, returning the local path.
export async function downloadBackupFile(accessToken: string, fileId: string): Promise<string> {
  const destUri = `${FileSystem.documentDirectory}drive-backup-${fileId}.zip`;
  const result = await FileSystem.downloadAsync(`${DRIVE_FILES_URL}/${fileId}?alt=media`, destUri, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (result.status === 401) throw new DriveAuthError();
  if (result.status !== 200) throw new Error(`Failed to download backup from Drive (status ${result.status})`);
  return destUri;
}

// Deletes a backup file from Drive — not currently exposed in the Settings
// UI (there's nothing to delete since the app only ever maintains one file
// in place), kept as a service capability for completeness/future use
// (e.g. a future "disconnect and remove cloud backup" option).
export async function deleteBackupFile(accessToken: string, fileId: string): Promise<void> {
  await driveRequest(accessToken, `${DRIVE_FILES_URL}/${fileId}`, { method: 'DELETE' });
}
