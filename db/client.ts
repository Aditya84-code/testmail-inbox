import { Pool } from "pg";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { parseEnv } from "@neon/env";
import config from "@/neon";
import * as schema from "./schema";

// Pooled connection (DATABASE_URL, the -pooler host) for app traffic.
// On Vercel Fluid compute, node-postgres + attachDatabasePool is Neon's recommended setup:
// idle connections are closed before a function instance is suspended.
const { postgres } = parseEnv(config, ["DATABASE_URL"]);

// Neon URLs carry sslmode=require, which pg treats as verify-full today but will weaken in pg v9.
// Ask for verify-full explicitly so certificate checks stay strict.
const connectionString = postgres.databaseUrl.replace(/sslmode=(prefer|require|verify-ca)\b/, "sslmode=verify-full");

const globalForDb = globalThis as unknown as { pgPool?: Pool };

// Reuse one pool across hot reloads in development.
const pool =
  globalForDb.pgPool ?? new Pool({ connectionString, max: 5 });
if (process.env.NODE_ENV !== "production") globalForDb.pgPool = pool;

attachDatabasePool(pool);

export const db = drizzle({ client: pool, schema });
