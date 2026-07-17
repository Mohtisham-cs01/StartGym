import { drizzle } from 'drizzle-orm/expo-sqlite';
import * as SQLite from 'expo-sqlite';
import * as schema from './schema';

// Open the database synchronously
export const expoDb = SQLite.openDatabaseSync('gymflow.db');

// Create the Drizzle instance
export const db = drizzle(expoDb, { schema });
