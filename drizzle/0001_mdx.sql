-- MDX editor tables
CREATE TABLE IF NOT EXISTS `folder` (
  `id` text PRIMARY KEY NOT NULL,
  `name` text NOT NULL,
  `parent_id` text,
  `owner_id` text NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`owner_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
CREATE INDEX IF NOT EXISTS `folder_parent_idx` ON `folder` (`parent_id`);
CREATE INDEX IF NOT EXISTS `folder_owner_idx` ON `folder` (`owner_id`);
CREATE UNIQUE INDEX IF NOT EXISTS `folder_unique_parent_name` ON `folder` (`parent_id`,`name`);

CREATE TABLE IF NOT EXISTS `file` (
  `id` text PRIMARY KEY NOT NULL,
  `name` text NOT NULL,
  `folder_id` text NOT NULL,
  `content` text NOT NULL DEFAULT '',
  `created_by` text NOT NULL,
  `updated_by` text,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`folder_id`) REFERENCES `folder`(`id`) ON UPDATE no action ON DELETE cascade,
  FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
  FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
CREATE INDEX IF NOT EXISTS `file_folder_idx` ON `file` (`folder_id`);
CREATE UNIQUE INDEX IF NOT EXISTS `file_unique_folder_name` ON `file` (`folder_id`,`name`);

CREATE TABLE IF NOT EXISTS `file_permission` (
  `file_id` text NOT NULL,
  `user_id` text NOT NULL,
  `role` text NOT NULL DEFAULT 'editor',
  FOREIGN KEY (`file_id`) REFERENCES `file`(`id`) ON UPDATE no action ON DELETE cascade,
  FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
CREATE UNIQUE INDEX IF NOT EXISTS `file_permission_pk` ON `file_permission` (`file_id`,`user_id`);
CREATE INDEX IF NOT EXISTS `file_permission_file_idx` ON `file_permission` (`file_id`);
CREATE INDEX IF NOT EXISTS `file_permission_user_idx` ON `file_permission` (`user_id`);
