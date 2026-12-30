import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { MIGRATIONS } from "./schema";

/*
  One database, two ways to run it.
  - On your computer: a small Postgres that lives in data/db. Nothing to install.
  - Online: any Postgres (Neon, Supabase, RDS). "npm run db" puts its address in DATABASE_URL.
  The SQL is the same for both.
*/
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;
export type Sql = <T = Row>(text: string, params?: unknown[]) => Promise<T[]>;
type Db = { sql: Sql; tx: <T>(job: (sql: Sql) => Promise<T>) => Promise<T> };

const DATA = path.join(/* turbopackIgnore: true */ process.cwd(), "data");

async function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { Pool } = await import("pg");
    const ca = process.env.DATABASE_CA?.replace(/\\n/g, "\n");
    const pool = new Pool({ connectionString: url, max: 5, connectionTimeoutMillis: 20_000, idleTimeoutMillis: 10_000, statement_timeout: 15_000, ...(ca ? { ssl: { ca } } : {}) });
    pool.on("error", (e) => console.error("Database connection dropped", e));
    return {
      sql: async (text, params) => (await pool.query(text, params as unknown[])).rows,
      tx: async (job) => {
        const c = await pool.connect();
        try {
          await c.query("begin");
          const out = await job(async (text, params) => (await c.query(text, params as unknown[])).rows);
          await c.query("commit");
          return out;
        } catch (e) {
          await c.query("rollback").catch(() => undefined);
          throw e;
        } finally {
          c.release();
        }
      },
    };
  }
  if (process.env.VERCEL) throw new Error("DATABASE_URL is missing. Add the address of a Postgres database.");
  const { PGlite } = await import("@electric-sql/pglite");
  await fs.mkdir(DATA, { recursive: true });
  const lite = await PGlite.create(path.join(DATA, "db"));
  return {
    sql: async <T,>(text: string, params?: unknown[]) => (await lite.query<T>(text, params)).rows,
    tx: (job) => lite.transaction((t) => job(async <T,>(text: string, params?: unknown[]) => (await t.query<T>(text, params)).rows)) as Promise<never>,
  };
}

async function open(): Promise<Db> {
  const db = await connect();
  await db.tx(async (sql) => {
    await sql("select pg_advisory_xact_lock(20261230)");
    await sql("create table if not exists migrations (n int primary key, at timestamptz not null default now())");
    const [{ n }] = await sql<{ n: number }>("select coalesce(max(n), 0)::int as n from migrations");
    for (let i = n; i < MIGRATIONS.length; i++) {
      for (const step of MIGRATIONS[i].split(/;\s*\n/).map((s) => s.trim()).filter(Boolean)) await sql(step);
      await sql("insert into migrations (n) values ($1)", [i + 1]);
    }
    if (n === 0) await (await import("./seed")).firstFill(sql);
  });
  return db;
}

const keep = globalThis as typeof globalThis & { __shopDb?: Promise<Db> };
function db() {
  keep.__shopDb ??= open().catch((e) => { keep.__shopDb = undefined; throw e; });
  return keep.__shopDb;
}

export const sql: Sql = async (text, params) => (await db()).sql(text, params);
/** Everything inside succeeds together or not at all. Use only the `sql` it hands you. */
/** Runs a transaction. If the database had to stop it because two transactions waited on each other
    (deadlock) or clashed, it is tried again, up to three times, after a short random wait. */
export const tx = async <T,>(job: (sql: Sql) => Promise<T>): Promise<T> => {
  const d = await db();
  for (let attempt = 1; ; attempt++) {
    try { return await d.tx(job); }
    catch (e) {
      const code = (e as { code?: string }).code;
      if (attempt >= 3 || (code !== "40P01" && code !== "40001")) throw e;
      await new Promise((r) => setTimeout(r, 20 + Math.random() * 80 * attempt));
    }
  }
};
