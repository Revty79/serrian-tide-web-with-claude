import dotenv from "dotenv";
import { defineConfig } from "drizzle-kit";

dotenv.config({ path: ".env.local", quiet: true });

// Separate from drizzle.config.ts so the functional site's history stays mergeable.
export default defineConfig({
  schema: ["authority", "membership", "store", "community", "transfer", "worlds", "schema"].map(name => `./src/db/platform/${name}.ts`),
  out: "./drizzle-platform",
  dialect: "postgresql",
  schemaFilter: ["platform"],
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
