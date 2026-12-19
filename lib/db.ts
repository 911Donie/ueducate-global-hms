import { promises as fs } from "node:fs";
import path from "node:path";
import { Pool, types, type PoolClient } from "pg";
import type { DB } from "./types";
import { SCHEMA_SQL, TABLES, fromRow, rowKey, toParams, type Table } from "./db-schema";
import { migrate, seed } from "./seed";

export { newId } from "./ids";
export { ADMIN_EMAIL } from "./seed";

/**
 * PostgreSQL store. Set DATABASE_URL (see .env.local); `npm run db` starts a
 * local server for development.
 *
 * The app reads a snapshot of all tables with readDB() and changes data with
 * mutate(fn): fn edits the snapshot, and only the rows that changed are
 * written back, inside one transaction. An advisory lock makes writes run one
 * at a time, even across several server processes.
 */

// Return DATE columns as "YYYY-MM-DD" text and BIGINT as numbers.
types.setTypeParser(types.builtins.DATE, (v) => v);
types.setTypeParser(types.builtins.INT8, (v) => Number(v));

const WRITE_LOCK = 4_242_001; // advisory lock id for writes
const LEGACY_JSON = path.join(process.cwd(), "data", "db.json");

type Global = typeof globalThis & { __hmPool?: Pool; __hmReady?: Promise<void> };
const g = globalThis as Global;

function pool(): Pool {
  if (!g.__hmPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is not set. Add it to .env.local (see README) and restart the server.");
    }
    g.__hmPool = new Pool({ connectionString, max: 10 });
  }
  return g.__hmPool;
}

async function connect(): Promise<PoolClient> {
  try {
    return await pool().connect();
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ECONNREFUSED" || code === "ENOTFOUND") {
      throw new Error("Cannot reach the PostgreSQL server in DATABASE_URL. Start it with `npm run db`.", { cause: err });
    }
    throw err;
  }
}

/** Run fn in a transaction, rolling back on error. */
async function transaction<T>(fn: (client: PoolClient) => Promise<T>, begin = "BEGIN"): Promise<T> {
  const client = await connect();
  try {
    await client.query(begin);
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function loadAll(client: PoolClient): Promise<DB> {
  const db = {} as Record<keyof DB, unknown[]>;
  for (const table of TABLES) {
    const cols = table.columns.map((x) => x.col).join(", ");
    const { rows } = await client.query(`SELECT ${cols} FROM ${table.name} ORDER BY seq`);
    db[table.key] = rows.map((row) => fromRow(table, row));
  }
  return db as unknown as DB;
}

type Snapshot = Map<keyof DB, Map<string, string>>;

function snapshot(db: DB): Snapshot {
  const snap: Snapshot = new Map();
  for (const table of TABLES) {
    const rows = new Map<string, string>();
    for (const obj of rowsOf(db, table)) rows.set(rowKey(table, obj), JSON.stringify(toParams(table, obj)));
    snap.set(table.key, rows);
  }
  return snap;
}

function rowsOf(db: DB, table: Table): Record<string, unknown>[] {
  return (db[table.key] ?? []) as unknown as Record<string, unknown>[];
}

/** Write the differences between `before` and `db`. */
async function sync(client: PoolClient, before: Snapshot, db: DB): Promise<void> {
  const after = snapshot(db);

  // Deletes first, children before parents.
  for (const table of [...TABLES].reverse()) {
    const old = before.get(table.key)!;
    const now = after.get(table.key)!;
    const gone = [...old.keys()].filter((k) => !now.has(k)).map((k) => k.split("|"));
    if (!gone.length) continue;
    const pk = table.primaryKey;
    const cast = (col: string) => (col === "token_hash" ? "text" : "uuid");
    const arrays = pk.map((_, i) => gone.map((parts) => parts[i]));
    const list = pk.map((col, i) => `$${i + 1}::${cast(col)}[]`).join(", ");
    await client.query(
      `DELETE FROM ${table.name} WHERE (${pk.join(", ")}) IN (SELECT * FROM unnest(${list}))`,
      arrays,
    );
  }

  // Then inserts and updates, parents before children.
  for (const table of TABLES) {
    const old = before.get(table.key)!;
    const changed = rowsOf(db, table).filter((obj) => {
      const key = rowKey(table, obj);
      return old.get(key) !== after.get(table.key)!.get(key);
    });
    if (changed.length) await upsert(client, table, changed);
  }
}

async function upsert(client: PoolClient, table: Table, objs: Record<string, unknown>[]): Promise<void> {
  const cols = table.columns.map((x) => x.col);
  const updates = cols.filter((col) => !table.primaryKey.includes(col)).map((col) => `${col} = EXCLUDED.${col}`);
  const perQuery = Math.floor(30000 / cols.length);
  for (let i = 0; i < objs.length; i += perQuery) {
    const chunk = objs.slice(i, i + perQuery);
    const params: unknown[] = [];
    const values = chunk.map((obj) => {
      const p = toParams(table, obj);
      const start = params.length;
      params.push(...p);
      return `(${p.map((_, j) => `$${start + j + 1}`).join(", ")})`;
    });
    await client.query(
      `INSERT INTO ${table.name} (${cols.join(", ")}) VALUES ${values.join(", ")}
       ON CONFLICT (${table.primaryKey.join(", ")}) DO UPDATE SET ${updates.join(", ")}`,
      params,
    );
  }
}

/** Data to start an empty database with: the old JSON file if there is one, else demo data. */
async function initialData(): Promise<DB> {
  try {
    const db = JSON.parse(await fs.readFile(LEGACY_JSON, "utf8")) as DB;
    for (const table of TABLES) if (!Array.isArray(db[table.key])) (db[table.key] as unknown[]) = [];
    console.log("[db] Imported data/db.json into PostgreSQL.");
    return db;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    return seed();
  }
}

/** Create the tables, fill an empty database and apply upgrades. Runs once per server process. */
function ready(): Promise<void> {
  g.__hmReady ??= transaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock($1)", [WRITE_LOCK]);
    await client.query(SCHEMA_SQL);
    let db = await loadAll(client);
    const before = snapshot(db);
    if (!db.users.length) db = await initialData();
    migrate(db);
    await sync(client, before, db);
  }).catch((err) => {
    g.__hmReady = undefined; // try again on the next request
    throw err;
  });
  return g.__hmReady;
}

/** Read a consistent snapshot of the database. */
export async function readDB(): Promise<DB> {
  await ready();
  return transaction(loadAll, "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
}

/** Load, change and save the database in one transaction. */
export async function mutate<T>(fn: (db: DB) => T): Promise<T> {
  await ready();
  return transaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock($1)", [WRITE_LOCK]);
    const db = await loadAll(client);
    const before = snapshot(db);
    const result = fn(db);
    await sync(client, before, db);
    return result;
  });
}
