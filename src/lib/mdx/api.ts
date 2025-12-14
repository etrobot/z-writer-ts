import { Folder, FileItem } from "./types";

async function req<T>(input: RequestInfo, init?: RequestInit) {
  const res = await fetch(input, {
    ...init,
    credentials: "include",
    headers: { "content-type": "application/json", ...(init?.headers || {}) },
  });
  if (!res.ok) throw new Error(await res.text());
  return (await res.json()) as T;
}

export const mdxApi = {
  listFolders(parentId?: string | null) {
    const q = parentId ? `?parentId=${encodeURIComponent(parentId)}` : "";
    return req<{ folders: Folder[] }>(`/api/mdx/folders${q}`);
  },
  createFolder(data: { name: string; parentId?: string | null }) {
    return req<{ folder: Folder }>(`/api/mdx/folders`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
  renameFolder(data: { id: string; name: string }) {
    return req<{ folder: Folder }>(`/api/mdx/folders`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },
  deleteFolder(id: string) {
    return req<{ ok: true }>(`/api/mdx/folders?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },
  listFiles(folderId: string) {
    return req<{ files: FileItem[] }>(`/api/mdx/files?folderId=${encodeURIComponent(folderId)}`);
  },
  createFile(data: { name: string; folderId: string; content?: string; type?: string }) {
    return req<{ file: FileItem }>(`/api/mdx/files`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  },
  updateFile(data: { id: string; name?: string; content?: string; type?: string }) {
    return req<{ file: FileItem }>(`/api/mdx/files`, {
      method: "PATCH",
      body: JSON.stringify(data),
    });
  },
  deleteFile(id: string) {
    return req<{ ok: true }>(`/api/mdx/files?id=${encodeURIComponent(id)}`, { method: "DELETE" });
  },
  move(data: { type: "file" | "folder"; id: string; targetFolderId: string | null }) {
    return req<{ file?: any; folder?: any }>(`/api/mdx/move`, { method: "POST", body: JSON.stringify(data) });
  },
  search(q: string) {
    return req<{ files: Array<{ id: string; name: string; folderId: string }>; folders: Array<{ id: string; name: string; parentId: string | null }> }>(`/api/mdx/search?q=${encodeURIComponent(q)}`);
  },
};
