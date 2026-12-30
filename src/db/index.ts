import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not configured.");
}

// The original site's databases must never be served, or written to, by this one.
const databaseName = decodeURIComponent(new URL(connectionString).pathname.slice(1));
if (/^serrian_tide(_dev|_prod(uction)?|_live)?$/.test(databaseName)) {
  throw new Error(`DATABASE_URL points at "${databaseName}", which belongs to the original site. Use serrian_tide_claude.`);
}

const pool = new Pool({
  connectionString,
});

// A database restart, restore or completed transfer closes idle connections. The
// pool opens new ones by itself; without this listener the website would stop.
pool.on("error", (error) => {
  console.warn("A database connection closed:", error.message);
});

export const db = drizzle(pool);

export { pool };
