/**
 * Runs a local PostgreSQL server for development, using the official
 * PostgreSQL binaries bundled by the `embedded-postgres` package (no system
 * install or admin rights needed). Data lives in ./.postgres and survives
 * restarts. Stop it with Ctrl+C.
 *
 *   npm run db         start the server (keep this terminal open)
 *
 * The settings match DATABASE_URL in .env.local. In production, point
 * DATABASE_URL at any PostgreSQL server instead and don't run this script.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import EmbeddedPostgres from "embedded-postgres";

const PORT = Number(process.env.PGPORT ?? 5432);
const USER = "hmcampus";
const PASSWORD = "hmcampus";
const DATABASE = "hmcampus";
const dir = path.join(process.cwd(), ".postgres");

const pg = new EmbeddedPostgres({
  databaseDir: dir,
  port: PORT,
  user: USER,
  password: PASSWORD,
  authMethod: "scram-sha-256",
  persistent: true,
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  onLog: () => {},
  onError: (e) => console.error(String(e).trim()),
});

const firstRun = !existsSync(path.join(dir, "PG_VERSION"));
if (firstRun) {
  console.log("Creating a new PostgreSQL cluster in .postgres ...");
  await pg.initialise();
}

try {
  await pg.start();
} catch (err) {
  console.error(`\nCould not start PostgreSQL on port ${PORT}. Is another server already using it?`);
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}

const client = pg.getPgClient("postgres", "localhost");
await client.connect();
const { rowCount } = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [DATABASE]);
if (!rowCount) await client.query(`CREATE DATABASE ${DATABASE}`);
const { rows } = await client.query("SHOW server_version");
await client.end();

console.log(`PostgreSQL ${rows[0].server_version} is running.`);
console.log(`  DATABASE_URL=postgres://${USER}:${PASSWORD}@localhost:${PORT}/${DATABASE}`);
console.log("Press Ctrl+C to stop.");

let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  console.log("\nStopping PostgreSQL ...");
  await pg.stop().catch(() => {});
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
process.on("SIGBREAK", shutdown);
// Keep the process alive while the server runs.
setInterval(() => {}, 1 << 30);
