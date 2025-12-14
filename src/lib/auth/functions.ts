import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { auth } from "~/lib/auth/auth";
import { env as cfEnv } from "cloudflare:workers";
export const $getUser = createServerFn({ method: "GET" }).handler(async () => {
  const req = getRequest() as any;
  const env = cfEnv || (globalThis as any).Cloudflare?.env || req?.env || (globalThis as any).env || (globalThis as any).__env;
  const session = await auth(env).api.getSession({
    headers: req.headers,
    returnHeaders: true,
  });

  // Forward any Set-Cookie headers to the client, e.g. for session/cache refresh
  const cookies = session.headers?.getSetCookie();
  if (cookies?.length) {
    setResponseHeader("Set-Cookie", cookies);
  }

  return session.response?.user || null;
});
