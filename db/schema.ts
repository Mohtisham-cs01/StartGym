import { sqliteTable, text, integer, real, index } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

export const members = sqliteTable('members', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  memberCode: text('member_code').notNull().unique(),
  photoUri: text('photo_uri'),
  name: text('name').notNull(),
  phone: text('phone').notNull(),
  address: text('address'),
  joinDate: text('join_date').notNull(),
  monthlyFee: real('monthly_fee').notNull(),
  discountType: text('discount_type', { enum: ['flat', 'percent', 'none'] })
    .notNull()
    .default('none'),
  discountValue: real('discount_value').notNull().default(0),
  dueDate: text('due_date').notNull(),
  status: text('status', { enum: ['active', 'inactive'] }).notNull().default('active'),
  isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
  creditBalance: real('credit_balance').notNull().default(0),
  notes: text('notes'),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(CURRENT_TIMESTAMP)`),
  updatedAt: text('updated_at')
    .notNull()
    .default(sql`(CURRENT_TIMESTAMP)`),
});

export const freezes = sqliteTable('freezes', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  memberId: integer('member_id')
    .notNull()
    .references(() => members.id, { onDelete: 'cascade' }),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  reason: text('reason'),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(CURRENT_TIMESTAMP)`),
}, (table) => [
  index('freezes_member_id_idx').on(table.memberId),
]);

export const payments = sqliteTable('payments', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  memberId: integer('member_id')
    .notNull()
    .references(() => members.id, { onDelete: 'cascade' }),
  receiptNumber: text('receipt_number').notNull().unique(),
  amount: real('amount').notNull(),
  balanceBefore: real('balance_before').notNull(),
  balanceAfter: real('balance_after').notNull(),
  paymentType: text('payment_type', { enum: ['full', 'partial', 'advance'] }).notNull(),
  monthsPaid: integer('months_paid').notNull().default(1),
  paymentMethod: text('payment_method', { enum: ['cash', 'jazzcash', 'easypaisa'] }).notNull(),
  paymentDate: text('payment_date').notNull(),
  // Due date as it stood before this payment — the start of the period this
  // payment covers, combined with monthsPaid for the receipt's "For" line.
  coveredFrom: text('covered_from').notNull(),
  notes: text('notes'),
  // Snapshot fields — receipt values must never change even if member's
  // profile fee/discount/name is edited later.
  memberNameAtPayment: text('member_name_at_payment').notNull(),
  feeAtPayment: real('fee_at_payment').notNull(),
  discountAtPayment: real('discount_at_payment').notNull().default(0),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(CURRENT_TIMESTAMP)`),
}, (table) => [
  index('payments_member_id_idx').on(table.memberId),
]);

export const expenseCategories = sqliteTable('expense_categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull().unique(),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(CURRENT_TIMESTAMP)`),
});

export const expenses = sqliteTable('expenses', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  categoryId: integer('category_id')
    .notNull()
    .references(() => expenseCategories.id, { onDelete: 'restrict' }),
  title: text('title').notNull(),
  amount: real('amount').notNull(),
  date: text('date').notNull(),
  notes: text('notes'),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(CURRENT_TIMESTAMP)`),
}, (table) => [
  index('expenses_category_id_idx').on(table.categoryId),
]);

export const settings = sqliteTable('settings', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  gymName: text('gym_name').notNull().default('My Gym'),
  ownerName: text('owner_name').notNull().default('Owner'),
  phone: text('phone'),
  address: text('address'),
  currency: text('currency').notNull().default('PKR'),
  theme: text('theme', { enum: ['light', 'dark', 'system'] }).notNull().default('system'),
  notificationEnabled: integer('notification_enabled', { mode: 'boolean' }).notNull().default(true),
  receiptPrefix: text('receipt_prefix').notNull().default('GYM'),
  lastReceiptNumber: integer('last_receipt_number').notNull().default(0),
  backupEnabled: integer('backup_enabled', { mode: 'boolean' }).notNull().default(false),
  backupLastSyncedAt: text('backup_last_synced_at'),
  // Actual PIN lives in expo-secure-store; this is only a UI flag.
  pinEnabled: integer('pin_enabled', { mode: 'boolean' }).notNull().default(false),
});

export const activityLogs = sqliteTable('activity_logs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  action: text('action').notNull(),
  entityType: text('entity_type'),
  entityId: integer('entity_id'),
  description: text('description').notNull(),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(CURRENT_TIMESTAMP)`),
});
