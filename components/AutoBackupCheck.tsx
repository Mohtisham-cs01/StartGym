import { useEffect } from 'react';
import { db } from '../db/client';
import { settings } from '../db/schema';
import * as BackupService from '../features/backup/BackupService';
import * as GoogleAuthService from '../features/backup/GoogleAuthService';
import { dialogService } from '../features/dialogs';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

// Best-effort check on app open — there's no reliable OS-level background
// cron for this, so "every 7 days" really means "next time the app is
// opened after 7+ days have passed".
//
// When connected to Google Drive, the backup runs completely silently using
// the saved session — per spec, this must never interrupt the user unless
// authentication has actually expired, in which case (and only then) it
// asks once whether to reconnect. When not connected, falls back to the
// original local-file share reminder.
export function AutoBackupCheck() {
  useEffect(() => {
    (async () => {
      try {
        const rows = await db.select().from(settings).limit(1);
        const row = rows[0];
        if (!row) return;
        const last = row.backupLastSyncedAt ? new Date(row.backupLastSyncedAt).getTime() : null;
        if (last && Date.now() - last < SEVEN_DAYS_MS) return;

        if (await GoogleAuthService.isConnected()) {
          const succeeded = await BackupService.backupToDrive({ interactive: false });
          if (succeeded) return;

          // backupToDrive's non-interactive path clears the saved session
          // itself when the failure is an expired/revoked auth — checking
          // isConnected() again distinguishes that from a transient failure
          // (e.g. no internet), which should stay silent.
          if (!(await GoogleAuthService.isConnected())) {
            const reconnect = await dialogService.confirm({
              title: 'Reconnect Google Drive',
              message: 'Your Google session expired, so your scheduled backup could not run. Reconnect now?',
              confirmText: 'Reconnect',
            });
            if (reconnect) {
              await GoogleAuthService.connect();
              await BackupService.backupToDrive({ interactive: false });
            }
          }
          return;
        }

        dialogService.custom({
          title: 'Backup Reminder',
          message: last ? "It's been over 7 days since your last backup. Back up now?" : 'You have not created a backup yet. Back up now?',
          buttons: [
            { text: 'Later', style: 'cancel' },
            { text: 'Backup Now', onPress: () => BackupService.shareBackupLocally() },
          ],
        });
      } catch (e) {
        console.error('Auto backup check failed:', e);
      }
    })();
  }, []);

  return null;
}
