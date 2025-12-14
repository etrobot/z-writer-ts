export type Folder = {
  id: string;
  name: string;
  parentId: string | null;
  ownerId: string;
  createdAt: string | Date;
  updatedAt: string | Date;
};

export type FileItem = {
  id: string;
  name: string;
  type: string; // e.g., 'mdx', 'todo', 'page', etc.
  folderId: string;
  content: string;
  createdBy: string;
  updatedBy: string | null;
  createdAt: string | Date;
  updatedAt: string | Date;
};
