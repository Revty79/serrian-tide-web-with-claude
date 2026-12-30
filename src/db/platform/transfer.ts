import { index, integer, jsonb, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { platform } from "./schema";

const moment = (name: string) => timestamp(name, { withTimezone: true });

/** Actor is a plain ID: the account may itself have arrived in a transfer. */
export const transferRun = platform.table("transfer_run", {
  id: uuid("id").primaryKey().defaultRandom(),
  mode: text("mode").$type<"replace" | "update">().notNull(),
  source: text("source").notNull(),
  status: text("status").$type<"completed" | "failed" | "undone">().notNull(),
  actorId: text("actor_id"),
  startedAt: moment("started_at").notNull(),
  finishedAt: moment("finished_at"),
  // The previous database (replace) or backup file (update) that Undo restores.
  recovery: text("recovery"),
  report: jsonb("report").notNull(),
}, t => [index("transfer_run_time").on(t.startedAt.desc())]);

/**
 * The checksum of each record as it last arrived from the original site. Comparing
 * it with both sides shows who changed a record since: them, us, or both.
 */
export const transferRecord = platform.table("transfer_record", {
  tableName: text("table_name").notNull(),
  recordKey: text("record_key").notNull(),
  checksum: text("checksum").notNull(),
}, t => [primaryKey({ columns: [t.tableName, t.recordKey] })]);

export const transferConflict = platform.table("transfer_conflict", {
  runId: uuid("run_id").notNull().references(() => transferRun.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
  tableName: text("table_name").notNull(),
  recordKey: text("record_key").notNull(),
  kind: text("kind").notNull(),
  detail: text("detail").notNull().default(""),
}, t => [primaryKey({ columns: [t.runId, t.position] })]);
