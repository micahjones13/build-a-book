import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/lib/env";
import * as schema from "./schema";

// Reuse the pool across hot reloads in development.
const globals = globalThis as { pool?: Pool };
const pool = (globals.pool ??= new Pool({ connectionString: env.DATABASE_URL, max: 5 }));

export const db = drizzle({ client: pool, schema, casing: "snake_case" });
