// import { createServerOnlyFn } from "@tanstack/react-start";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { betterAuth } from "better-auth/minimal";
import { tanstackStartCookies } from "better-auth/tanstack-start";

import { getDb, type Env } from "~/lib/db";

// function to create auth instance lazily
const createAuth = (env?: any) =>
  betterAuth({
   baseURL: env?.VITE_BASE_URL ?? "http://localhost:8787",
   telemetry: {
     enabled: false,
   },
   // Ensure secret is provided from Cloudflare bindings or process.env
   secret: env?.BETTER_AUTH_SECRET ?? process.env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(getDb(env), {
      provider: "sqlite",
    }),

    // https://www.better-auth.com/docs/integrations/tanstack#usage-tips
    plugins: [tanstackStartCookies()],

    // https://www.better-auth.com/docs/concepts/session-management#session-caching
    session: {
      cookieCache: {
        enabled: true,
        maxAge: 5 * 60, // 5 minutes
      },
    },

    // https://www.better-auth.com/docs/concepts/oauth
    socialProviders: {
      google: {
        clientId: env?.GOOGLE_CLIENT_ID ?? process.env.GOOGLE_CLIENT_ID,
        clientSecret: env?.GOOGLE_CLIENT_SECRET ?? process.env.GOOGLE_CLIENT_SECRET,
      },
    },

    // Disable email/password login; only Google is allowed
    emailAndPassword: {
      enabled: false,
    },

    experimental: {
      // https://www.better-auth.com/docs/adapters/drizzle#joins-experimental
      joins: true,
    },
  });

export const auth = (env?: any) => createAuth(env);
