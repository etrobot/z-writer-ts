import { createFileRoute } from "@tanstack/react-router";
import { auth } from "~/lib/auth/auth";
import { env as cfEnv } from "cloudflare:workers";

export const Route = createFileRoute("/api/auth/callback/$provider")({
  server: {
    handlers: {
      GET: ({ request }) => {
        const env = cfEnv || (globalThis as any).Cloudflare?.env || (request as any).env || (globalThis as any).env || (globalThis as any).__env;
        return auth(env).handler(request);
      },
      POST: ({ request }) => {
        const env = cfEnv || (globalThis as any).Cloudflare?.env || (request as any).env || (globalThis as any).env || (globalThis as any).__env;
        return auth(env).handler(request);
      },
    },
  },
});
