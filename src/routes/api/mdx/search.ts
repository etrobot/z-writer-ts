import { createFileRoute } from "@tanstack/react-router";
import { and, eq, like, or } from "drizzle-orm";
import { getDb } from "~/lib/db";
import { file, filePermission, folder } from "~/lib/db/schema";
import { getRequest } from "@tanstack/react-start/server";
import { auth } from "~/lib/auth/auth";
import { env as cfEnv } from "cloudflare:workers";

function json(data: any, init?: number | ResponseInit) {
  return new Response(JSON.stringify(data), {
    status: typeof init === "number" ? init : init?.status ?? 200,
    headers: { "content-type": "application/json", ...(typeof init === "object" ? init.headers : {}) },
  });
}

export const Route = createFileRoute("/api/mdx/search")({
  server: {
    loaders: {
      async GET() {
        const req = getRequest() as any;
        const env = cfEnv || (globalThis as any).Cloudflare?.env || req?.env || (globalThis as any).env || (globalThis as any).__env;
        const session = await auth(env).api.getSession({ headers: req.headers });
        const user = session.response?.user;
        if (!user) return json({ error: "Unauthorized" }, 401);
        const db = getDb(env);
        const q = new URL(req.url).searchParams.get("q") || "";
        const pattern = `%${q}%`;

        const fileRows = await db
          .select({ id: file.id, name: file.name, folderId: file.folderId })
          .from(file)
          .leftJoin(filePermission, eq(filePermission.fileId, file.id))
          .where(
            and(
              or(eq(file.createdBy, user.id), eq(filePermission.userId, user.id)),
              or(like(file.name, pattern), like(file.content, pattern)),
            ),
          );

        const folderRows = await db
          .select({ id: folder.id, name: folder.name, parentId: folder.parentId })
          .from(folder)
          .where(and(eq(folder.ownerId, user.id), like(folder.name, pattern)));

        return json({ files: fileRows, folders: folderRows });
      },
    },
  },
});
