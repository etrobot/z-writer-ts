-- Add type column to file for future Notion-like extensibility
ALTER TABLE `file` ADD COLUMN `type` text NOT NULL DEFAULT 'mdx';
