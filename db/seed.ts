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

    const membersCount = await db.select({ value: count() }).from(members);
    if (membersCount[0].value === 0) {
      const today = todayStr();
      const dummyMembers = [
        { name: 'Ali Khan', phone: '03001234567', memberCode: 'MEM-001', joinDate: addDays(today, -30), monthlyFee: 500000, dueDate: addDays(today, -10) },
        { name: 'Sara Ahmed', phone: '03002345678', memberCode: 'MEM-002', joinDate: addDays(today, -60), monthlyFee: 300000, dueDate: addDays(today, -5) },
        { name: 'Usman Ali', phone: '03003456789', memberCode: 'MEM-003', joinDate: addDays(today, -15), monthlyFee: 400000, dueDate: addDays(today, 15) },
        { name: 'Zainab Shah', phone: '03004567890', memberCode: 'MEM-004', joinDate: addDays(today, -45), monthlyFee: 500000, dueDate: addDays(today, 1) },
        { name: 'Omar Farooq', phone: '03005678901', memberCode: 'MEM-005', joinDate: addDays(today, -100), monthlyFee: 600000, dueDate: addDays(today, -12) },
        { name: 'Aisha Malik', phone: '03006789012', memberCode: 'MEM-006', joinDate: addDays(today, -20), monthlyFee: 450000, dueDate: addDays(today, 10) },
        { name: 'Bilal Qureshi', phone: '03007890123', memberCode: 'MEM-007', joinDate: addDays(today, -80), monthlyFee: 550000, dueDate: addDays(today, -20) },
        { name: 'Fatima Noor', phone: '03008901234', memberCode: 'MEM-008', joinDate: addDays(today, -120), monthlyFee: 350000, dueDate: addDays(today, -2) },
        { name: 'Hassan Raza', phone: '03009012345', memberCode: 'MEM-009', joinDate: addDays(today, -5), monthlyFee: 500000, dueDate: addDays(today, 25) },
        { name: 'Khadija Bibi', phone: '03000123456', memberCode: 'MEM-010', joinDate: addDays(today, -40), monthlyFee: 400000, dueDate: addDays(today, 1) },
      ];
      await db.insert(members).values(dummyMembers);
    }
  } catch (e) {
    console.error('Error seeding DB:', e);
  }
}
