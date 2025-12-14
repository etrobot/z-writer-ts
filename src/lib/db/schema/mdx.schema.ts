import { relations, sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, unique } from "drizzle-orm/sqlite-core";
import { user } from "./auth.schema";

export const folder = sqliteTable(
  "folder",
  {
    id: text("id").primaryKey().notNull(),
    name: text("name").notNull(),
    parentId: text("parent_id"),
    ownerId: text("owner_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
  },
  (table) => ({
    parentIdx: index("folder_parent_idx").on(table.parentId),
    ownerIdx: index("folder_owner_idx").on(table.ownerId),
    uniqueNameInParent: unique("folder_unique_parent_name").on(table.parentId, table.name),
  }),
);

export const file = sqliteTable(
  "file",
  {
    id: text("id").primaryKey().notNull(),
    name: text("name").notNull(),
    type: text("type").notNull().default("mdx"),
    folderId: text("folder_id").notNull().references(() => folder.id, { onDelete: "cascade" }),
    content: text("content").notNull().default(""),
    createdBy: text("created_by").notNull().references(() => user.id, { onDelete: "cascade" }),
    updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
  },
  (table) => ({
    folderIdx: index("file_folder_idx").on(table.folderId),
    uniqueNameInFolder: unique("file_unique_folder_name").on(table.folderId, table.name),
  }),
);

export const filePermission = sqliteTable(
  "file_permission",
  {
    fileId: text("file_id").notNull().references(() => file.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["owner", "editor", "viewer"] }).notNull().default("editor"),
  },
  (table) => ({
    pk: unique("file_permission_pk").on(table.fileId, table.userId),
    fileIdx: index("file_permission_file_idx").on(table.fileId),
    userIdx: index("file_permission_user_idx").on(table.userId),
  }),
);

export const folderRelations = relations(folder, ({ many, one }) => ({
  parent: one(folder, { fields: [folder.parentId], references: [folder.id] }),
  children: many(folder),
  files: many(file),
  owner: one(user, { fields: [folder.ownerId], references: [user.id] }),
}));

export const fileRelations = relations(file, ({ one, many }) => ({
  folder: one(folder, { fields: [file.folderId], references: [folder.id] }),
  createdByUser: one(user, { fields: [file.createdBy], references: [user.id] }),
  updatedByUser: one(user, { fields: [file.updatedBy], references: [user.id] }),
  permissions: many(filePermission),
}));

export const filePermissionRelations = relations(filePermission, ({ one }) => ({
  file: one(file, { fields: [filePermission.fileId], references: [file.id] }),
  user: one(user, { fields: [filePermission.userId], references: [user.id] }),
}));
