import { useCallback, useEffect, useState } from 'react';
import { db, subscribeToRefresh } from '../db/client';
import { settings } from '../db/schema';

type SettingsRow = typeof settings.$inferSelect;

// Shared read of the single settings row, used by every screen that needs
// the gym's currency/name/etc. instead of each one re-implementing its own
// `db.select().from(settings).limit(1)` + refresh-subscription boilerplate.
export function useSettings() {
  const [row, setRow] = useState<SettingsRow | null>(null);
  const [loaded, setLoaded] = useState(false);

  const fetchSettings = useCallback(async () => {
    try {
      const rows = await db.select().from(settings).limit(1);
      setRow(rows[0] ?? null);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
    const unsubscribe = subscribeToRefresh(fetchSettings);
    return unsubscribe;
  }, [fetchSettings]);

  return { settings: row, currency: row?.currency ?? 'PKR', loaded };
}
