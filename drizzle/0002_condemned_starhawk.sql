-- Converts every monetary column from float rupees to integer minor units
-- (paisa = rupees * 100), so financial math never accumulates floating-point
-- drift. This migration is idempotent-safe in the sense that it only ever
-- runs once per database (drizzle-kit's migrator tracks applied migrations
-- in its own journal table), but the arithmetic itself does not have a
-- built-in "already converted" guard — do not hand-run this file twice
-- against the same database.
--
-- members.discount_value and payments.discount_at_payment are dual-purpose:
-- when discount_type is 'flat' the value is money (scaled by 100 below);
-- when 'percent' it is a plain 0-100 percentage and must NOT be scaled.
-- payments.discount_at_payment has no discount_type snapshot of its own
-- (the column has never been read anywhere in the app — it's write-only),
-- so it is scaled unconditionally here to match its sibling fee_at_payment;
-- this only affects a field with no current reader.
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_expenses` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`category_id` integer NOT NULL,
	`title` text NOT NULL,
	`amount` integer NOT NULL,
	`date` text NOT NULL,
	`notes` text,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `expense_categories`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
INSERT INTO `__new_expenses`("id", "category_id", "title", "amount", "date", "notes", "created_at")
SELECT "id", "category_id", "title", CAST(ROUND("amount" * 100) AS INTEGER), "date", "notes", "created_at" FROM `expenses`;--> statement-breakpoint
DROP TABLE `expenses`;--> statement-breakpoint
ALTER TABLE `__new_expenses` RENAME TO `expenses`;--> statement-breakpoint
CREATE INDEX `expenses_category_id_idx` ON `expenses` (`category_id`);--> statement-breakpoint
CREATE TABLE `__new_members` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`member_code` text NOT NULL,
	`photo_uri` text,
	`name` text NOT NULL,
	`phone` text NOT NULL,
	`address` text,
	`join_date` text NOT NULL,
	`monthly_fee` integer NOT NULL,
	`discount_type` text DEFAULT 'none' NOT NULL,
	`discount_value` integer DEFAULT 0 NOT NULL,
	`due_date` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`is_archived` integer DEFAULT false NOT NULL,
	`credit_balance` integer DEFAULT 0 NOT NULL,
	`notes` text,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	`updated_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_members`("id", "member_code", "photo_uri", "name", "phone", "address", "join_date", "monthly_fee", "discount_type", "discount_value", "due_date", "status", "is_archived", "credit_balance", "notes", "created_at", "updated_at")
SELECT "id", "member_code", "photo_uri", "name", "phone", "address", "join_date",
  CAST(ROUND("monthly_fee" * 100) AS INTEGER),
  "discount_type",
  CASE WHEN "discount_type" = 'percent' THEN CAST(ROUND("discount_value") AS INTEGER) ELSE CAST(ROUND("discount_value" * 100) AS INTEGER) END,
  "due_date", "status", "is_archived",
  CAST(ROUND("credit_balance" * 100) AS INTEGER),
  "notes", "created_at", "updated_at" FROM `members`;--> statement-breakpoint
DROP TABLE `members`;--> statement-breakpoint
ALTER TABLE `__new_members` RENAME TO `members`;--> statement-breakpoint
CREATE UNIQUE INDEX `members_member_code_unique` ON `members` (`member_code`);--> statement-breakpoint
CREATE TABLE `__new_payments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`member_id` integer NOT NULL,
	`receipt_number` text NOT NULL,
	`amount` integer NOT NULL,
	`balance_before` integer NOT NULL,
	`balance_after` integer NOT NULL,
	`payment_type` text NOT NULL,
	`months_paid` integer DEFAULT 1 NOT NULL,
	`payment_method` text NOT NULL,
	`payment_date` text NOT NULL,
	`covered_from` text NOT NULL,
	`notes` text,
	`member_name_at_payment` text NOT NULL,
	`fee_at_payment` integer NOT NULL,
	`discount_at_payment` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_payments`("id", "member_id", "receipt_number", "amount", "balance_before", "balance_after", "payment_type", "months_paid", "payment_method", "payment_date", "covered_from", "notes", "member_name_at_payment", "fee_at_payment", "discount_at_payment", "created_at")
SELECT "id", "member_id", "receipt_number",
  CAST(ROUND("amount" * 100) AS INTEGER),
  CAST(ROUND("balance_before" * 100) AS INTEGER),
  CAST(ROUND("balance_after" * 100) AS INTEGER),
  "payment_type", "months_paid", "payment_method", "payment_date", "covered_from", "notes", "member_name_at_payment",
  CAST(ROUND("fee_at_payment" * 100) AS INTEGER),
  CAST(ROUND("discount_at_payment" * 100) AS INTEGER),
  "created_at" FROM `payments`;--> statement-breakpoint
DROP TABLE `payments`;--> statement-breakpoint
ALTER TABLE `__new_payments` RENAME TO `payments`;--> statement-breakpoint
CREATE UNIQUE INDEX `payments_receipt_number_unique` ON `payments` (`receipt_number`);--> statement-breakpoint
CREATE INDEX `payments_member_id_idx` ON `payments` (`member_id`);--> statement-breakpoint
PRAGMA foreign_keys=ON;
