CREATE TABLE `expense_categories` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL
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
	FOREIGN KEY (`category_id`) REFERENCES `expense_categories`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE TABLE `fee_records` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`member_id` integer NOT NULL,
	`month` text NOT NULL,
	`year` integer NOT NULL,
	`amount` real NOT NULL,
	`status` text NOT NULL,
	`due_date` text NOT NULL,
	`paid_at` text,
	`notes` text,
	FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `members` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`photo` text,
	`name` text NOT NULL,
	`phone` text NOT NULL,
	`email` text,
	`join_date` text NOT NULL,
	`monthly_fee` real NOT NULL,
	`created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`gym_name` text DEFAULT 'My Gym' NOT NULL,
	`owner_name` text DEFAULT 'Owner' NOT NULL,
	`currency` text DEFAULT 'USD' NOT NULL,
	`theme` text DEFAULT 'system' NOT NULL,
	`notification_enabled` integer DEFAULT true NOT NULL,
	`backup_enabled` integer DEFAULT false NOT NULL
);
