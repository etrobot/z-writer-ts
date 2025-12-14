import { createFileRoute } from "@tanstack/react-router";
import { and, eq, inArray, or } from "drizzle-orm";
import { getDb } from "~/lib/db";
import { file, filePermission, folder } from "~/lib/db/schema";
import { getRequest } from "@tanstack/react-start/server";
import { auth } from "~/lib/auth/auth";
import { env as cfEnv } from "cloudflare:workers";
import { nanoid } from "~/lib/utils";

function json(data: any, init?: number | ResponseInit) {
  return new Response(JSON.stringify(data), {
    status: typeof init === "number" ? init : init?.status ?? 200,
    headers: { "content-type": "application/json", ...(typeof init === "object" ? init.headers : {}) },
  });
}

async function requireUser(req: Request) {
  const env = cfEnv || (globalThis as any).Cloudflare?.env || (req as any)?.env || (globalThis as any).env || (globalThis as any).__env;
  const session = await auth(env).api.getSession({ headers: (req as any).headers });
  const user = session.response?.user;
  if (!user) throw json({ error: "Unauthorized" }, 401);
  return { env, user } as const;
}

export const Route = createFileRoute("/api/mdx/files")({
  server: {
    loaders: {
      async GET() {
        const req = getRequest() as any;
        const { env, user } = await requireUser(req).catch((r) => { throw r; });
        const db = getDb(env);
        const folderId = new URL(req.url).searchParams.get("folderId");
        if (!folderId) return json({ error: "Missing folderId" }, 400);
        // files current user can view in this folder
        const rows = await db
          .select()
          .from(file)
          .leftJoin(filePermission, eq(filePermission.fileId, file.id))
          .where(and(
            eq(file.folderId, folderId),
            or(
              eq(file.createdBy, user.id),
              eq(filePermission.userId, user.id),
            ),
          ));
        const files = rows.map((r) => r.file);
        return json({ files });
      },
    },
    handlers: {
      async POST({ request }) {
        const req = request as any;
        const { env, user } = await requireUser(req).catch((r) => { throw r; });
        const db = getDb(env);
        const body = await request.json();
        const id = nanoid();
        const now = new Date();
        const data = {
          id,
          name: body.name as string,
          type: (body.type as string) ?? "mdx",
          folderId: body.folderId as string,
          content: body.content ?? "",
          createdBy: user.id as string,
          updatedBy: user.id as string,
          createdAt: now,
          updatedAt: now,
        };
        await db.insert(file).values(data);
        // add owner permission
        await db.insert(filePermission).values({ fileId: id, userId: user.id, role: "owner" });
        return json({ file: data }, 201);
      },
      async PATCH({ request }) {
        const req = request as any;
        const { env, user } = await requireUser(req).catch((r) => { throw r; });
        const db = getDb(env);
        const body = await request.json();
        const { id, name, content, type } = body as { id: string; name?: string; content?: string; type?: string };
        // ensure permission
        const can = await db
          .select({ id: file.id })
          .from(file)
          .leftJoin(filePermission, eq(filePermission.fileId, file.id))
          .where(and(
            eq(file.id, id),
            or(eq(file.createdBy, user.id), eq(filePermission.userId, user.id)),
          ));
        if (!can.length) return json({ error: "Forbidden" }, 403);
        const [f] = await db
          .update(file)
          .set({ name, content, type, updatedBy: user.id, updatedAt: new Date() })
          .where(eq(file.id, id))
          .returning();
        return json({ file: f });
      },
      async DELETE({ request }) {
        const req = request as any;
        const { env, user } = await requireUser(req).catch((r) => { throw r; });
        const db = getDb(env);
        const { searchParams } = new URL(req.url);
        const id = searchParams.get("id");
        if (!id) return json({ error: "Missing id" }, 400);
        // only owner can delete
        const isOwner = await db
          .select()
          .from(filePermission)
          .where(and(eq(filePermission.fileId, id), eq(filePermission.userId, user.id), eq(filePermission.role, "owner")));
        if (!isOwner.length) return json({ error: "Forbidden" }, 403);
        await db.delete(file).where(eq(file.id, id));
        return json({ ok: true });
      },
    },
  },
});
