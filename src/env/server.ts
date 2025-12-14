import { createEnv } from "@t3-oss/env-core";
import * as z from "zod";

export const env = createEnv({
  server: {
    // DATABASE_URL removed - using Cloudflare D1 instead
    VITE_BASE_URL: z.url().default("http://localhost:8787"),
    // BETTER_AUTH_SECRET is now optional, will be provided by Cloudflare env
    BETTER_AUTH_SECRET: z.string().min(1).optional(),

    // OAuth2 providers, optional, update as needed
    GITHUB_CLIENT_ID: z.string().optional(),
    GITHUB_CLIENT_SECRET: z.string().optional(),
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional(),
  },
  runtimeEnv: process.env,
});

