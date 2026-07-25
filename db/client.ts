import { drizzle } from 'drizzle-orm/expo-sqlite';
import * as SQLite from 'expo-sqlite';
import * as schema from './schema';

const DB_FILENAME = 'liftdesk-v2.db';

// Filename bumped to v2 for the v3 spec schema rewrite (members/freezes/
// payments/activityLogs) — guarantees every dev environment (Expo Go, dev
// client, simulators) starts from a clean file instead of colliding with
// tables left over from the old schema or earlier migration-baseline resets.
let expoDbInstance = SQLite.openDatabaseSync(DB_FILENAME);
let dbInstance = drizzle(expoDbInstance, {
  schema,
  logger: __DEV__,
});

// `db` is imported as a stable binding throughout the app
// (`import { db } from '.../db/client'`). Wrapping it in a Proxy lets
// reconnectDb() below swap in a freshly-opened connection (after a backup
// restore replaces the .db file on disk) without every one of those
// consumers needing to re-import anything — every db.select()/insert()/etc.
// call is transparently forwarded to whichever real instance is current.
// Any function property is bound to the real instance before being handed
// back, so `this` inside drizzle's own methods is always the real db
// object, never the Proxy, however the caller invokes it.
export const db: typeof dbInstance = new Proxy({} as typeof dbInstance, {
  get(_target, prop, _receiver) {
    const value = Reflect.get(dbInstance as object, prop, dbInstance);
    return typeof value === 'function' ? value.bind(dbInstance) : value;
  },
});

// Closes the current SQLite connection and opens a fresh one against the
// same filename, so a file replaced on disk (e.g. by features/backup/
// restore.ts overwriting it with a restored backup) is actually re-read
// instead of continuing to serve stale state from the old connection.
// Restoring a backup taken by an older version of the app can bring back a
// database that's behind on schema migrations (e.g. still storing money as
// float rupees instead of integer paisa) — callers must run pending
// migrations immediately after calling this (see restore.ts), or the app
// will read that old data under the current code's assumptions and every
// amount will be wrong.
export function reconnectDb() {
  try {
    expoDbInstance.closeSync();
  } catch (e) {
    console.error('Error closing previous DB connection during reconnect:', e);
  }
  expoDbInstance = SQLite.openDatabaseSync(DB_FILENAME);
  dbInstance = drizzle(expoDbInstance, { schema, logger: __DEV__ });
}

// Global refresh callbacks for real-time updates
let refreshCallbacks: (() => void)[] = [];

// Register a callback for global refresh
export const subscribeToRefresh = (callback: () => void) => {
  refreshCallbacks.push(callback);
  return () => {
    refreshCallbacks = refreshCallbacks.filter(cb => cb !== callback);
  };
};

// Helper function to force refresh live queries globally
export const refreshDatabase = () => {
  // This forces expo-sqlite to emit an onDatabaseChange event, which Drizzle's useLiveQuery listens to!
  try {
    expoDbInstance.execSync('UPDATE settings SET id = id WHERE id = 1');
  } catch(e) {}

  // Trigger all registered refresh callbacks
  refreshCallbacks.forEach(callback => {
    try {
      callback();
    } catch (error) {
      console.error('Refresh callback error:', error);
    }
  });
};
