import { useEffect, useMemo, useState, useCallback } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { authQueryOptions } from "~/lib/auth/queries";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { mdxApi } from "~/lib/mdx/api";
import Editor, { loader as monacoLoader } from "@monaco-editor/react";
import type { FileItem, Folder } from "~/lib/mdx/types";
import { FilePlus, FolderPlus, RefreshCw, FolderMinus, File as FileIcon, ChevronRight, ChevronDown } from "lucide-react";

export const Route = createFileRoute("/(authenticated)/editor")({
  beforeLoad: async ({ context }) => {
    const user = await context.queryClient.ensureQueryData({
      ...authQueryOptions(),
      revalidateIfStale: true,
    });
    if (!user) throw new Error("Unauthorized");
    return { user };
  },
  component: EditorPage,
});

function EditorPage() {
  // Tree state
  const [rootFolders, setRootFolders] = useState<Folder[]>([]);
  const [children, setChildren] = useState<Record<string, Folder[]>>({});
  const [fileMap, setFileMap] = useState<Record<string, FileItem[]>>({});
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  
  // Selection
  const [currentFolder, setCurrentFolder] = useState<string | null>(null);
  const [currentFile, setCurrentFile] = useState<FileItem | null>(null);
  const [draft, setDraft] = useState("");

  // Global search
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ files: Array<{ id: string; name: string; folderId: string }>; folders: Array<{ id: string; name: string; parentId: string | null }> } | null>(null);

  // Initial root load
  useEffect(() => {
    mdxApi.listFolders(null).then((r) => setRootFolders(r.folders));
  }, []);

  // Load draft from localStorage when switching files
  useEffect(() => {
    if (!currentFile) {
      setDraft("");
      return;
    }
    const key = `mdx_draft_${currentFile.id}`;
    const cached = typeof window !== "undefined" ? localStorage.getItem(key) : null;
    if (cached != null) setDraft(cached);
    else setDraft(currentFile.content ?? "");
  }, [currentFile?.id]);

  // Expand/collapse
  const toggleExpand = useCallback(async (id: string) => {
    setExpanded((e) => {
      const nextState = !e[id];
      if (nextState) {
        // Load children and files if expanding
        Promise.all([
          mdxApi.listFolders(id),
          mdxApi.listFiles(id)
        ]).then(([foldersRes, filesRes]) => {
          setChildren((c) => ({ ...c, [id]: foldersRes.folders }));
          setFileMap((m) => ({ ...m, [id]: filesRes.files }));
        });
      }
      return { ...e, [id]: nextState };
    });
  }, []);

  // Drag and drop logic
  const onDragStart = (ev: React.DragEvent, payload: { type: "file" | "folder"; id: string }) => {
    ev.dataTransfer.setData("application/json", JSON.stringify(payload));
  };

  const onDropOnFolder = async (ev: React.DragEvent, targetFolderId: string | null) => {
    ev.preventDefault();
    try {
      const data = JSON.parse(ev.dataTransfer.getData("application/json")) as { type: "file" | "folder"; id: string };
      await mdxApi.move({ ...data, targetFolderId });
      
      // Refresh target folder
      if (targetFolderId) {
        const [foldersRes, filesRes] = await Promise.all([
          mdxApi.listFolders(targetFolderId),
          mdxApi.listFiles(targetFolderId)
        ]);
        setChildren((c) => ({ ...c, [targetFolderId]: foldersRes.folders }));
        setFileMap((m) => ({ ...m, [targetFolderId]: filesRes.files }));
      } else {
        // Refresh root
        const r = await mdxApi.listFolders(null);
        setRootFolders(r.folders);
      }
    } catch {}
  };

  const handleSearch = useCallback(async (q: string) => {
    setQuery(q);
    if (!q.trim()) return setResults(null);
    const r = await mdxApi.search(q);
    setResults(r);
  }, []);

  const handleRefresh = useCallback(async () => {
    const r = await mdxApi.listFolders(null);
    setRootFolders(r.folders);
    // Refresh all expanded folders
    Object.keys(expanded).forEach(id => {
      if (expanded[id]) {
        Promise.all([
          mdxApi.listFolders(id),
          mdxApi.listFiles(id)
        ]).then(([foldersRes, filesRes]) => {
          setChildren((c) => ({ ...c, [id]: foldersRes.folders }));
          setFileMap((m) => ({ ...m, [id]: filesRes.files }));
        });
      }
    });
  }, [expanded]);

  const handleCollapseAll = useCallback(() => {
    setExpanded({});
  }, []);

  return (
    <div className="flex h-[calc(100svh-48px)] flex-col bg-background text-foreground">
      {/* VSCode-like Menu Bar */}
      <MenuBar
        canNewFile={!!currentFolder}
        onNewFile={async () => {
          const name = prompt("New file name")?.trim();
          if (!name || !currentFolder) return alert("Select a folder first");
          const { file } = await mdxApi.createFile({ name, folderId: currentFolder, content: "# New MDX" });
          setFileMap((map) => ({
             ...map,
             [currentFolder]: [...(map[currentFolder] || []), file]
          }));
          setCurrentFile(file);
        }}
        onNewFolder={async () => {
          const name = prompt("New folder name")?.trim();
          if (!name) return;
          const { folder } = await mdxApi.createFolder({ name, parentId: currentFolder });
          if (!currentFolder) {
            setRootFolders((f) => [...f, folder]);
          } else {
            setChildren((c) => ({ ...c, [currentFolder]: [...(c[currentFolder] || []), folder] }));
            // Ensure expanded to see new folder
            if (!expanded[currentFolder]) toggleExpand(currentFolder);
          }
        }}
        onRefresh={handleRefresh}
        onCollapseAll={handleCollapseAll}
        onSearch={(q) => handleSearch(q)}
      />

      <div className="flex min-h-0 flex-1">
        {/* Tree sidebar */}
        <div className="w-72 shrink-0 border-r bg-muted/10 p-2 overflow-y-auto">
          <div className="text-xs font-semibold text-muted-foreground mb-2 px-2">EXPLORER</div>
          <div className="space-y-0.5">
            <div
              className={`flex items-center gap-1 w-full cursor-pointer truncate rounded px-2 py-1 text-sm hover:bg-muted/50 ${currentFolder===null?"bg-accent !text-accent-foreground":""}`}
              onClick={() => setCurrentFolder(null)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => onDropOnFolder(e, null)}
            >
              <FolderPlus className="h-4 w-4 shrink-0" />
              <span>Root</span>
            </div>
            {rootFolders.map((f) => (
              <FolderNode key={f.id} node={f} depth={0}
                expandedMap={expanded}
                childrenMap={children}
                fileMap={fileMap}
                currentFolderId={currentFolder}
                currentFileId={currentFile?.id}
                onToggle={toggleExpand}
                onFocusFolder={(id) => setCurrentFolder(id)}
                onSelectFile={(f) => {
                  setCurrentFile(f);
                  setCurrentFolder(f.folderId); // Context follows selection
                }}
                onRename={async (nf) => {
                  const { folder: updated } = await mdxApi.renameFolder({ id: nf.id, name: nf.name });
                  setRootFolders((list) => list.map((x) => (x.id === nf.id ? updated : x)));
                   handleRefresh(); 
                }}
                onDelete={async (id) => {
                  if (!confirm("Delete folder?")) return;
                  await mdxApi.deleteFolder(id);
                  handleRefresh();
                  if (currentFolder === id) setCurrentFolder(null);
                }}
                onDragStart={onDragStart}
                onDropOnFolder={onDropOnFolder}
              />
            ))}
          </div>
        </div>

        {/* Main area */}
        <div className="flex min-w-0 flex-1 flex-col">
          {results && (
            <div className="border-b p-2 text-sm bg-muted/20">
              <div className="mb-1 text-xs text-muted-foreground">Search results</div>
              <div className="flex flex-wrap gap-2">
                {results.folders.map((r) => (
                  <button key={r.id} className="flex items-center gap-1 rounded border bg-background px-2 py-1 hover:bg-accent" onClick={() => { 
                    setCurrentFolder(r.id); 
                    setResults(null); 
                  }}>
                    <FolderPlus className="h-3 w-3" /> {r.name}
                  </button>
                ))}
                {results.files.map((r) => (
                  <button key={r.id} className="flex items-center gap-1 rounded border bg-background px-2 py-1 hover:bg-accent" onClick={async () => {
                    setCurrentFolder(r.folderId);
                    const list = await mdxApi.listFiles(r.folderId);
                    setFileMap(m => ({...m, [r.folderId]: list.files}));
                    const f = list.files.find((x) => x.id === r.id) || null;
                    if (f) setCurrentFile(f);
                    setResults(null);
                  }}>
                    <FileIcon className="h-3 w-3" /> {r.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          
          <div className="grid min-h-0 flex-1 grid-cols-2" onKeyDown={(e) => {
            // Cmd/Ctrl+S to save
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
              e.preventDefault();
              (async () => {
                if (!currentFile) return;
                const { file } = await mdxApi.updateFile({ id: currentFile.id, name: currentFile.name, content: draft });
                setCurrentFile(file);
                setFileMap((m) => ({
                   ...m, 
                   [file.folderId]: (m[file.folderId] || []).map(x => x.id === file.id ? file : x)
                }));
              })();
            }
          }}>
             {currentFile ? (
               <>
                <Monaco source={draft} onChange={setDraft} />
                <MdxPreview source={draft} />
               </>
             ) : (
                <div className="col-span-2 flex items-center justify-center text-muted-foreground">
                  Select a file to edit
                </div>
             )}
          </div>
        </div>
      </div>
    </div>
  );
}

function FolderNode({ 
  node, 
  depth, 
  expandedMap, 
  childrenMap, 
  fileMap,
  currentFolderId,
  currentFileId,
  onToggle, 
  onFocusFolder, 
  onSelectFile,
  onRename, 
  onDelete, 
  onDragStart, 
  onDropOnFolder 
}: {
  node: Folder;
  depth: number;
  expandedMap: Record<string, boolean>;
  childrenMap: Record<string, Folder[]>;
  fileMap: Record<string, FileItem[]>;
  currentFolderId: string | null;
  currentFileId: string | undefined;
  onToggle: (id: string) => void;
  onFocusFolder: (id: string) => void;
  onSelectFile: (f: FileItem) => void;
  onRename: (node: Folder) => void | Promise<void>;
  onDelete: (id: string) => void | Promise<void>;
  onDragStart: (e: React.DragEvent, p: { type: "file" | "folder"; id: string }) => void;
  onDropOnFolder: (e: React.DragEvent, id: string | null) => void;
}) {
  const padding = 8 + depth * 12;
  const expanded = !!expandedMap[node.id];
  const isSelected = currentFolderId === node.id;

  return (
    <div>
      <div
        className={`flex items-center gap-1 hover:bg-muted/50 cursor-pointer py-1 pr-2 rounded text-sm group ${isSelected ? "bg-accent text-accent-foreground" : ""}`}
        style={{ paddingLeft: padding }}
        draggable
        onDragStart={(e) => onDragStart(e, { type: "folder", id: node.id })}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => onDropOnFolder(e, node.id)}
        onClick={(e) => {
           e.stopPropagation();
           onFocusFolder(node.id); // Selecting the folder
           onToggle(node.id);     // And toggling expand
        }}
        onDoubleClick={(e) => {
           e.stopPropagation();
           onToggle(node.id);
        }}
      >
        <button 
          className="p-0.5 hover:bg-muted-foreground/20 rounded" 
          onClick={(e) => { e.stopPropagation(); onToggle(node.id); }}
        >
          {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        </button>
        <div className="flex-1 truncate select-none flex items-center gap-2">
           <FolderPlus className="h-3 w-3 text-blue-500" />
           {node.name}
        </div>
        <div className="opacity-0 group-hover:opacity-100 flex gap-1 bg-background/50 rounded">
            {/* Actions could go here */}
        </div>
      </div>
      
      {expanded && (
        <div>
          {(childrenMap[node.id] || []).map((c) => (
            <FolderNode key={c.id}
              node={c}
              depth={depth + 1}
              expandedMap={expandedMap}
              childrenMap={childrenMap}
              fileMap={fileMap}
              currentFolderId={currentFolderId}
              currentFileId={currentFileId}
              onToggle={onToggle}
              onFocusFolder={onFocusFolder}
              onSelectFile={onSelectFile}
              onRename={onRename}
              onDelete={onDelete}
              onDragStart={onDragStart}
              onDropOnFolder={onDropOnFolder}
            />
          ))}
          {(fileMap[node.id] || []).map((f) => (
            <div 
               key={f.id}
               className={`flex items-center gap-2 py-1 pr-2 rounded text-sm hover:bg-muted/50 cursor-pointer ${currentFileId === f.id ? "bg-accent/50 text-accent-foreground" : ""}`}
               style={{ paddingLeft: padding + 20 }} // Indent specifically for file
               draggable
               onDragStart={(e) => onDragStart(e, { type: "file", id: f.id })}
               onClick={(e) => {
                 e.stopPropagation();
                 onSelectFile(f);
               }}
            >
               <FileIcon className="h-3 w-3 text-muted-foreground" />
               <span className="truncate">{f.name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Monaco({ source, onChange }: { source: string; onChange: (v: string) => void }) {
  // optional: set CDN for Monaco if needed
  monacoLoader.config({ paths: { vs: "https://cdn.jsdelivr.net/npm/monaco-editor@0.52.0/min/vs" } });
  return (
    <div className="min-w-0 border-r h-full">
      <Editor
        height="100%"
        defaultLanguage="markdown"
        value={source}
        onChange={(v) => onChange(v ?? "")}
        theme="vs-dark"
        options={{ fontSize: 14, minimap: { enabled: false }, wordWrap: "on" }}
      />
    </div>
  );
}

function MenuBar({ canNewFile, onNewFile, onNewFolder, onRefresh, onCollapseAll, onSearch }: {
  canNewFile: boolean;
  onNewFile: () => void | Promise<void>;
  onNewFolder: () => void | Promise<void>;
  onRefresh: () => void | Promise<void>;
  onCollapseAll: () => void | Promise<void>;
  onSearch: (q: string) => void | Promise<void>;
}) {
  const [q, setQ] = useState("");
  return (
    <div className="flex items-center gap-1 border-b px-2 py-1 bg-muted/40 text-muted-foreground">
      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onNewFile} disabled={!canNewFile} title="New File">
        <FilePlus className="h-4 w-4" />
      </Button>
      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onNewFolder} title="New Folder">
        <FolderPlus className="h-4 w-4" />
      </Button>
      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onRefresh} title="Refresh">
        <RefreshCw className="h-4 w-4" />
      </Button>
      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onCollapseAll} title="Collapse Folders">
        <FolderMinus className="h-4 w-4" />
      </Button>

      {/* Right aligned search */}
      <div className="ml-auto flex items-center gap-2">
        <Input placeholder="Search..." value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => {
          if (e.key === "Enter") onSearch(q);
        }} className="h-8 w-64 h-7 text-xs" />
        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => onSearch(q)}>Search</Button>
      </div>
    </div>
  );
}

function MdxPreview({ source }: { source: string }) {
  // Minimal markdown-only preview using <pre>; replace with proper MDX renderer if desired
  return (
    <div className="prose h-full min-w-0 overflow-auto p-4 dark:prose-invert max-w-none">
      <pre className="whitespace-pre-wrap font-mono text-sm">{source}</pre>
    </div>
  );
}
