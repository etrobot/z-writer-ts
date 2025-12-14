import { createFileRoute } from "@tanstack/react-router";
import { and, eq } from "drizzle-orm";
import { getDb } from "~/lib/db";
import { file, folder } from "~/lib/db/schema";
import { getRequest } from "@tanstack/react-start/server";
import { auth } from "~/lib/auth/auth";
import { env as cfEnv } from "cloudflare:workers";

function json(data: any, init?: number | ResponseInit) {
  return new Response(JSON.stringify(data), {
    status: typeof init === "number" ? init : init?.status ?? 200,
    headers: { "content-type": "application/json", ...(typeof init === "object" ? init.headers : {}) },
  });
}

export const Route = createFileRoute("/api/mdx/move")({
  server: {
    handlers: {
      async POST({ request }) {
        const req = request as any;
        const env = cfEnv || (globalThis as any).Cloudflare?.env || req?.env || (globalThis as any).env || (globalThis as any).__env;
        const session = await auth(env).api.getSession({ headers: req.headers });
        const user = session.response?.user;
        if (!user) return json({ error: "Unauthorized" }, 401);
        const db = getDb(env);

        const body = await request.json();
        const { type, id, targetFolderId } = body as { type: "file" | "folder"; id: string; targetFolderId: string | null };

        if (type === "file") {
          // move file to another folder (permission: createdBy or has any permission)
          const f = await db.select().from(file).where(eq(file.id, id));
          if (!f.length) return json({ error: "Not found" }, 404);
          // naive permission: owner/creator only for move
          if (f[0].createdBy !== user.id) return json({ error: "Forbidden" }, 403);
          const [updated] = await db.update(file).set({ folderId: targetFolderId as any, updatedBy: user.id, updatedAt: new Date() }).where(eq(file.id, id)).returning();
          return json({ file: updated });
        } else {
          // move folder under another folder (permission: only owner)
          const rows = await db.select().from(folder).where(and(eq(folder.id, id), eq(folder.ownerId, user.id)));
          if (!rows.length) return json({ error: "Forbidden or not found" }, 403);
          if (targetFolderId === id) return json({ error: "Cannot move folder into itself" }, 400);
          const [updated] = await db.update(folder).set({ parentId: targetFolderId as any, updatedAt: new Date() }).where(eq(folder.id, id)).returning();
          return json({ folder: updated });
        }
      },
    },
  },
});
