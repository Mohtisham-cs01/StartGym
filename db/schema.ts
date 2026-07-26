import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';

export const members = sqliteTable('members', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  memberCode: text('member_code').notNull().unique(),
  photoUri: text('photo_uri'),
  name: text('name').notNull(),
  phone: text('phone').notNull(),
  address: text('address'),
  joinDate: text('join_date').notNull(),
  // Money columns are integer minor units (paisa for PKR) — see
  // utils/feeCalculations.ts toMinorUnits/fromMinorUnits/formatCurrency.
  monthlyFee: integer('monthly_fee').notNull(),
  discountType: text('discount_type', { enum: ['flat', 'percent', 'none'] })
    .notNull()
    .default('none'),
  // Minor units when discountType is 'flat'; a plain 0-100 integer percentage
  // when discountType is 'percent' (see calculatePayableFee).
  discountValue: integer('discount_value').notNull().default(0),
  dueDate: text('due_date').notNull(),
  status: text('status', { enum: ['active', 'inactive'] }).notNull().default('active'),
  isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
  // Non-negative "banked pool" toward this member's next due fee(s) — see
  // utils/feeCalculations.ts planPayment(). Never negative; a member being
  // behind isn't stored here, it's derived on demand from
  // (payableFee - creditBalance) once they're actually overdue.
  creditBalance: integer('credit_balance').notNull().default(0),
  notes: text('notes'),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(CURRENT_TIMESTAMP)`),
  updatedAt: text('updated_at')
    .notNull()
    .default(sql`(CURRENT_TIMESTAMP)`),
}, (table) => [
  index('members_due_date_idx').on(table.dueDate),
  index('members_status_idx').on(table.status),
]);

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
  // Minor units (paisa) — see members.monthlyFee comment above.
  amount: integer('amount').notNull(),
  balanceBefore: integer('balance_before').notNull(),
  balanceAfter: integer('balance_after').notNull(),
  paymentType: text('payment_type', { enum: ['full', 'partial', 'advance'] }).notNull(),
  monthsPaid: integer('months_paid').notNull().default(1),
  paymentMethod: text('payment_method', { enum: ['cash', 'jazzcash', 'easypaisa'] }).notNull(),
  paymentDate: text('payment_date').notNull(),
  // Due date as it stood before this payment — the start of the period this
  // payment covers, combined with monthsPaid for the receipt's "For" line.
  coveredFrom: text('covered_from').notNull(),
  // Minor units. Money handed back to the member instead of being banked as
  // credit (owner chose "Return Change" for an overpayment on Collect Fee).
  // `amount` above is net revenue actually kept — this is purely informational
  // so the receipt can show "Received X, Change Y" without parsing notes text.
  changeGiven: integer('change_given').notNull().default(0),
  notes: text('notes'),
  // Snapshot fields — receipt values must never change even if member's
  // profile fee/discount/name is edited later.
  memberNameAtPayment: text('member_name_at_payment').notNull(),
  feeAtPayment: integer('fee_at_payment').notNull(),
  discountAtPayment: integer('discount_at_payment').notNull().default(0),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(CURRENT_TIMESTAMP)`),
}, (table) => [
  index('payments_member_id_idx').on(table.memberId),
  index('payments_payment_date_idx').on(table.paymentDate),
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
  amount: integer('amount').notNull(), // minor units (paisa)
  date: text('date').notNull(),
  notes: text('notes'),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(CURRENT_TIMESTAMP)`),
}, (table) => [
  index('expenses_category_id_idx').on(table.categoryId),
  index('expenses_date_idx').on(table.date),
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
  // Minor units. Prefilled into the Add Member form's Monthly Fee field so
  // the owner isn't retyping the same number for every new member — still
  // freely editable per member (e.g. a discounted or custom-rate member).
  defaultMonthlyFee: integer('default_monthly_fee').notNull().default(0),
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
