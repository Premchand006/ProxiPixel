import { existsSync } from "node:fs";
import type { Config } from "drizzle-kit";

// drizzle-kit runs outside Next.js, so .env.local isn't loaded for it the way
// it is for `next dev`/`next build`. Load it here (Node 22's built-in loader).
// Variables already set in the shell win, so a one-off
// `DIRECT_URL=... pnpm drizzle:migrate` still targets another database.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

// DIRECT_URL (session pooler, port 5432) is preferred for migrations: DDL needs
// a session, which Supabase's transaction pooler (DATABASE_URL, 6543) doesn't
// keep. `drizzle:generate` needs no URL, so an empty one is allowed here.
export default {
  schema: "./db/schema.ts",
  out: "./db/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DIRECT_URL || process.env.DATABASE_URL || "",
  },
  strict: true,
  verbose: true,
} satisfies Config;
