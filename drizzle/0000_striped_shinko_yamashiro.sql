CREATE TABLE `activity_logs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`action` text NOT NULL,
	`entity_type` text,
	`entity_id` integer,
	`description` text NOT NULL,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `expense_categories` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `expense_categories_name_unique` ON `expense_categories` (`name`);--> statement-breakpoint
CREATE TABLE `expenses` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`category_id` integer NOT NULL,
	`title` text NOT NULL,
	`amount` real NOT NULL,
	`date` text NOT NULL,
	`notes` text,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	FOREIGN KEY (`category_id`) REFERENCES `expense_categories`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE TABLE `freezes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`member_id` integer NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text NOT NULL,
	`reason` text,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `members` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`member_code` text NOT NULL,
	`photo_uri` text,
	`name` text NOT NULL,
	`phone` text NOT NULL,
	`address` text,
	`join_date` text NOT NULL,
	`monthly_fee` real NOT NULL,
	`discount_type` text DEFAULT 'none' NOT NULL,
	`discount_value` real DEFAULT 0 NOT NULL,
	`due_date` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`is_archived` integer DEFAULT false NOT NULL,
	`credit_balance` real DEFAULT 0 NOT NULL,
	`notes` text,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	`updated_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `members_member_code_unique` ON `members` (`member_code`);--> statement-breakpoint
CREATE TABLE `payments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`member_id` integer NOT NULL,
	`receipt_number` text NOT NULL,
	`amount` real NOT NULL,
	`balance_before` real NOT NULL,
	`balance_after` real NOT NULL,
	`payment_type` text NOT NULL,
	`months_paid` integer DEFAULT 1 NOT NULL,
	`payment_method` text NOT NULL,
	`payment_date` text NOT NULL,
	`covered_from` text NOT NULL,
	`notes` text,
	`member_name_at_payment` text NOT NULL,
	`fee_at_payment` real NOT NULL,
	`discount_at_payment` real DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `payments_receipt_number_unique` ON `payments` (`receipt_number`);--> statement-breakpoint
CREATE TABLE `settings` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`gym_name` text DEFAULT 'My Gym' NOT NULL,
	`owner_name` text DEFAULT 'Owner' NOT NULL,
	`phone` text,
	`address` text,
	`currency` text DEFAULT 'PKR' NOT NULL,
	`theme` text DEFAULT 'system' NOT NULL,
	`notification_enabled` integer DEFAULT true NOT NULL,
	`receipt_prefix` text DEFAULT 'GYM' NOT NULL,
	`last_receipt_number` integer DEFAULT 0 NOT NULL,
	`backup_enabled` integer DEFAULT false NOT NULL,
	`backup_last_synced_at` text,
	`pin_enabled` integer DEFAULT false NOT NULL
);
