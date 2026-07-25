import { useEffect } from 'react';
import { Alert } from 'react-native';
import { db } from '../db/client';
import { settings } from '../db/schema';
import { shareBackupLocally } from '../features/backup/backup';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

// Best-effort reminder checked on app open — there's no reliable OS-level
// background cron for this, so "every 7 days" really means "next time the
// app is opened after 7+ days have passed".
export function AutoBackupCheck() {
  useEffect(() => {
    (async () => {
      try {
        const rows = await db.select().from(settings).limit(1);
        const row = rows[0];
        if (!row) return;
        const last = row.backupLastSyncedAt ? new Date(row.backupLastSyncedAt).getTime() : null;
        if (last && Date.now() - last < SEVEN_DAYS_MS) return;

        Alert.alert(
          'Backup Reminder',
          last ? "It's been over 7 days since your last backup. Back up now?" : 'You have not created a backup yet. Back up now?',
          [
            { text: 'Later', style: 'cancel' },
            { text: 'Backup Now', onPress: () => shareBackupLocally().catch((e) => Alert.alert('Backup Failed', e?.message ?? 'Unexpected error')) },
          ]
        );
      } catch (e) {
        console.error('Auto backup check failed:', e);
      }
    })();
  }, []);

  return null;
}
