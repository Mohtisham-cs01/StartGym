import { drizzle } from 'drizzle-orm/expo-sqlite';
import * as SQLite from 'expo-sqlite';
import * as schema from './schema';

// Open the database synchronously
export const expoDb = SQLite.openDatabaseSync('gymflow.db');

// Create the Drizzle instance with live queries enabled
export const db = drizzle(expoDb, { 
  schema,
  logger: __DEV__
});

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
  // This will trigger a re-render for live query components
  expoDb.execSync('PRAGMA schema_version');
  
  // Trigger all registered refresh callbacks
  refreshCallbacks.forEach(callback => {
    try {
      callback();
    } catch (error) {
      console.error('Refresh callback error:', error);
    }
  });
};
