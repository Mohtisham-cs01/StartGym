import * as FileSystem from 'expo-file-system/legacy';

const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';
const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files';

export interface DriveBackupFile {
  id: string;
  name: string;
  createdTime: string;
  size: string;
}

// Uploads a local file to the signed-in user's Drive using the `drive.file`
// scope — the app can only see/manage files it created, never the user's
// existing Drive contents.
export async function uploadFileToDrive(accessToken: string, localUri: string, filename: string): Promise<string> {
  const base64Data = await FileSystem.readAsStringAsync(localUri, { encoding: FileSystem.EncodingType.Base64 });
  const boundary = `liftdesk-${Date.now()}`;
  const metadata = { name: filename, mimeType: 'application/zip' };

  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/zip\r\n` +
    `Content-Transfer-Encoding: base64\r\n\r\n` +
    `${base64Data}\r\n` +
    `--${boundary}--`;

  const response = await fetch(DRIVE_UPLOAD_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });

  if (!response.ok) {
    throw new Error(`Drive upload failed (${response.status}): ${await response.text()}`);
  }
  const json = await response.json();
  return json.id;
}

// Lists backup zips previously uploaded by this app, newest first.
export async function listDriveBackups(accessToken: string): Promise<DriveBackupFile[]> {
  const params = new URLSearchParams({
    q: "name contains 'liftdesk-backup' and trashed = false",
    fields: 'files(id,name,createdTime,size)',
    orderBy: 'createdTime desc',
    spaces: 'drive',
  });

  const response = await fetch(`${DRIVE_FILES_URL}?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) {
    throw new Error(`Failed to list Drive backups (${response.status}): ${await response.text()}`);
  }
  const json = await response.json();
  return json.files ?? [];
}

// Downloads a Drive backup file to a local path.
export async function downloadDriveFile(accessToken: string, fileId: string): Promise<string> {
  const destUri = `${FileSystem.documentDirectory}drive-backup-${fileId}.zip`;
  const result = await FileSystem.downloadAsync(`${DRIVE_FILES_URL}/${fileId}?alt=media`, destUri, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (result.status !== 200) {
    throw new Error(`Failed to download backup from Drive (status ${result.status})`);
  }
  return destUri;
}
