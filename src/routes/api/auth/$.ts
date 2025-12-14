import { createFileRoute } from "@tanstack/react-router";
import { auth } from "~/lib/auth/auth";
import { env as cfEnv } from "cloudflare:workers";
export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: ({ request }) => {
        const env = (globalThis as any).Cloudflare?.env || (request as any).env || (globalThis as any).env || (globalThis as any).__env;
        // Vinxi/Vite runtime might stick env on global or request
        // For now, let's try to pass whatever we find
        console.log("Auth Handler Env keys:", env ? Object.keys(env) : "undefined");
        return auth(env).handler(request);
      },
      POST: ({ request }) => {
        const env = (globalThis as any).Cloudflare?.env || (request as any).env || (globalThis as any).env || (globalThis as any).__env;
        return auth(env).handler(request);
      },
    },
  },
});
