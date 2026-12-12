import { loadEnvConfig } from "@next/env";
import { defineConfig } from "drizzle-kit";

// drizzle-kit runs outside Next.js, so load .env (and friends) the same way Next does.
loadEnvConfig(process.cwd());

// Migrations use the direct (unpooled) connection, as Neon recommends.
// Same explicit sslmode as db/client.ts so certificate checks stay strict.
const url = (process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "").replace(
  /sslmode=(prefer|require|verify-ca)\b/,
  "sslmode=verify-full",
);

export default defineConfig({
  schema: "./db/schema.ts",
  out: "./db/migrations",
  dialect: "postgresql",
  dbCredentials: { url },
  // neon_auth is managed by Neon Auth; never let drizzle-kit touch it.
  schemaFilter: ["public"],
});
