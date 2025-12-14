import type { D1Database } from "@cloudflare/workers-types";
import { drizzle } from "drizzle-orm/d1";

import * as schema from "~/lib/db/schema";

// Type for Cloudflare environment
export interface Env {
  DB: D1Database;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  BETTER_AUTH_SECRET?: string;
}

// Get D1 database from Cloudflare context
// This will be injected by the Cloudflare vite plugin
export function getDb(env?: Env) {
  // Prefer explicit env
  let resolvedEnv: any = env;

  if (!resolvedEnv) {
    const g: any = globalThis as any;
    // Try multiple well-known locations where Cloudflare env may be injected
    resolvedEnv =
      g.env ||
      g.Cloudflare?.env ||
      g.cloudflare?.env ||
      g.__env ||
      undefined;
  }

  if (!resolvedEnv?.DB) {
    // Helpful diagnostics
    try {
      console.log("Global keys:", Object.keys(globalThis));
      const g: any = globalThis as any;
      const possible = [
        ["env", g.env],
        ["Cloudflare.env", g.Cloudflare?.env],
        ["cloudflare.env", g.cloudflare?.env],
        ["__env", g.__env],
      ];
      console.log(
        "Env candidates:",
        possible.map(([k, v]) => `${k}: ${v ? Object.keys(v as any).join(",") : "undefined"}`),
      );
    } catch {}

    throw new Error(
      "D1 database binding not found. Make sure DB is bound in wrangler.toml",
    );
  }

  return drizzle(resolvedEnv.DB as D1Database, { schema, casing: "snake_case" });
}

// For server-side usage
// For server-side usage
// export const db = getDb();




