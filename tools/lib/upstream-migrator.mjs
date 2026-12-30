import path from "node:path";
import { migrate as original } from "drizzle-orm/node-postgres/migrator";
import { root } from "./database.mjs";

/** The original history, then the platform tables once that history is complete. */
export async function migrate(database, config) {
  await original(database, config);
  if (!config.migrationsTable && path.resolve(config.migrationsFolder) === path.join(root, "drizzle")) {
    await original(database, { migrationsFolder: path.join(root, "drizzle-platform"), migrationsTable: "__platform_migrations" });
  }
}
