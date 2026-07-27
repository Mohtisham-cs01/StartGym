import { count } from 'drizzle-orm';
import { db } from './client';
import { settings, expenseCategories, members } from './schema';
import { todayStr, addDays } from '../utils/feeCalculations';

// Runs once after migrations succeed — creates the single settings row and
// default expense categories if this is a fresh database.
export async function seedDatabase() {
  try {
    const settingsCount = await db.select({ value: count() }).from(settings);
    if (settingsCount[0].value === 0) {
      await db.insert(settings).values({});
    }
    const categoriesCount = await db.select({ value: count() }).from(expenseCategories);
    if (categoriesCount[0].value === 0) {
      await db.insert(expenseCategories).values([
        { name: 'Rent / Lease' },
        { name: 'Electricity Bill' },
        { name: 'Water Bill' },
        { name: 'Gas Bill' },
        { name: 'Internet & WiFi' },
        { name: 'Equipment Purchase' },
        { name: 'Equipment Repair' },
        { name: 'Equipment Maintenance' },
        { name: 'Supplements & Products' },
        { name: 'Staff Salaries' },
        { name: 'Trainer Fees' },
        { name: 'Cleaning & Hygiene' },
        { name: 'Marketing & Ads' },
        { name: 'Software & Apps' },
        { name: 'Insurance' },
        { name: 'Miscellaneous' },
      ]);
    }

    // Mock members removed as per user request.
  } catch (e) {
    console.error('Error seeding DB:', e);
  }
}
