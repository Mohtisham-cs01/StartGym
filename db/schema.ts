import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

export const members = sqliteTable('members', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  photo: text('photo'),
  name: text('name').notNull(),
  phone: text('phone').notNull(),
  email: text('email'),
  joinDate: text('join_date').notNull(),
  monthlyFee: real('monthly_fee').notNull(),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(CURRENT_TIMESTAMP)`),
});

export const feeRecords = sqliteTable('fee_records', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  memberId: integer('member_id')
    .notNull()
    .references(() => members.id, { onDelete: 'cascade' }),
  month: text('month').notNull(),
  year: integer('year').notNull(),
  amount: real('amount').notNull(),
  status: text('status', { enum: ['Paid', 'Unpaid'] }).notNull(),
  dueDate: text('due_date').notNull(),
  paidAt: text('paid_at'),
  notes: text('notes'),
  notificationId: text('notification_id'),
});

export const expenseCategories = sqliteTable('expense_categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull().unique(),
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
});

export const settings = sqliteTable('settings', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  gymName: text('gym_name').notNull().default('My Gym'),
  ownerName: text('owner_name').notNull().default('Owner'),
  currency: text('currency').notNull().default('USD'),
  theme: text('theme', { enum: ['light', 'dark', 'system'] }).notNull().default('system'),
  notificationEnabled: integer('notification_enabled', { mode: 'boolean' }).notNull().default(true),
  backupEnabled: integer('backup_enabled', { mode: 'boolean' }).notNull().default(false),
});
