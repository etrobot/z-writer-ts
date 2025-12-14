import { getRequest } from "@tanstack/react-start/server";
import { auth } from "~/lib/auth/auth";
import { env as cfEnv } from "cloudflare:workers";

export async function getSessionUser() {
  const req = getRequest() as any;
  const env = cfEnv || (globalThis as any).Cloudflare?.env || req?.env || (globalThis as any).env || (globalThis as any).__env;
  const session = await auth(env).api.getSession({ headers: req.headers, returnHeaders: false });
  return session.response?.user || null;
}
