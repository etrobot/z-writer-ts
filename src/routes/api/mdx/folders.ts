import { createFileRoute } from "@tanstack/react-router";
import { and, eq, sql } from "drizzle-orm";
import { nanoid } from "~/lib/utils";
import { getDb } from "~/lib/db";
import { folder, file } from "~/lib/db/schema";
import { getRequest } from "@tanstack/react-start/server";
import { auth } from "~/lib/auth/auth";
import { env as cfEnv } from "cloudflare:workers";

function json(data: any, init?: number | ResponseInit) {
  return new Response(JSON.stringify(data), {
    status: typeof init === "number" ? init : init?.status ?? 200,
    headers: { "content-type": "application/json", ...(typeof init === "object" ? init.headers : {}) },
  });
}

export const Route = createFileRoute("/api/mdx/folders")({
  server: {
    loaders: {
      async GET() {
        const req = getRequest() as any;
        const env = cfEnv || (globalThis as any).Cloudflare?.env || req?.env || (globalThis as any).env || (globalThis as any).__env;
        const db = getDb(env);
        const session = await auth(env).api.getSession({ headers: req.headers });
        const user = session.response?.user;
        if (!user) return json({ error: "Unauthorized" }, 401);

        const parentId = (new URL(req.url).searchParams.get("parentId")) || null;
        const folders = await db
          .select()
          .from(folder)
          .where(
            parentId
              ? and(eq(folder.parentId, parentId), eq(folder.ownerId, user.id))
              : and(sql`parent_id IS NULL`, eq(folder.ownerId, user.id)),
          );
        return json({ folders });
      },
    },
    handlers: {
      async POST({ request }) {
        const req = request as any;
        const env = cfEnv || (globalThis as any).Cloudflare?.env || req?.env || (globalThis as any).env || (globalThis as any).__env;
        const db = getDb(env);
        const session = await auth(env).api.getSession({ headers: req.headers });
        const user = session.response?.user;
        if (!user) return json({ error: "Unauthorized" }, 401);
        const body = await request.json();
        const id = nanoid();
        const now = new Date();
        const data = {
          id,
          name: body.name as string,
          parentId: body.parentId as string | null | undefined,
          ownerId: user.id as string,
          createdAt: now,
          updatedAt: now,
        };
        await db.insert(folder).values(data);
        return json({ folder: data }, 201);
      },
      async PATCH({ request }) {
        const req = request as any;
        const env = cfEnv || (globalThis as any).Cloudflare?.env || req?.env || (globalThis as any).env || (globalThis as any).__env;
        const db = getDb(env);
        const session = await auth(env).api.getSession({ headers: req.headers });
        const user = session.response?.user;
        if (!user) return json({ error: "Unauthorized" }, 401);
        const body = await request.json();
        const { id, name } = body as { id: string; name: string };
        const [f] = await db.update(folder).set({ name, updatedAt: new Date() }).where(and(eq(folder.id, id), eq(folder.ownerId, user.id))).returning();
        if (!f) return json({ error: "Not found" }, 404);
        return json({ folder: f });
      },
      async DELETE({ request }) {
        const req = request as any;
        const env = cfEnv || (globalThis as any).Cloudflare?.env || req?.env || (globalThis as any).env || (globalThis as any).__env;
        const db = getDb(env);
        const session = await auth(env).api.getSession({ headers: req.headers });
        const user = session.response?.user;
        if (!user) return json({ error: "Unauthorized" }, 401);
        const { searchParams } = new URL(req.url);
        const id = searchParams.get("id");
        if (!id) return json({ error: "Missing id" }, 400);
        const res = await db.delete(folder).where(and(eq(folder.id, id), eq(folder.ownerId, user.id)));
        return json({ ok: true });
      },
    },
  },
});
