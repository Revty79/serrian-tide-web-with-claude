import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { setting } from "@/db/administration-schema";
import type { Connection, Transaction } from "./core";
import { recordEvent } from "./history";

/** Null means the Website Owner has not decided. Nothing here is guessed. */
export type Settings = {
  "store.currency": string;
  "store.open": boolean;
  "store.commissionBps": number | null;
  "store.refundWindowDays": number | null;
  "store.refundRemovesAccess": boolean | null;
  "hosting.enforceLimits": boolean;
};
const defaults: Settings = {
  "store.currency": "USD", "store.open": true, "store.commissionBps": null, "store.refundWindowDays": null,
  "store.refundRemovesAccess": null, "hosting.enforceLimits": false,
};

export async function readSettings(connection: Connection = db): Promise<Settings> {
  const rows = await connection.select({ key: setting.key, value: setting.value }).from(setting);
  const saved = Object.fromEntries(rows.filter(row => Object.hasOwn(defaults, row.key)).map(row => [row.key, row.value]));
  return { ...defaults, ...saved } as Settings;
}

const JSON_NULL = sql`'null'::jsonb`;

export async function saveSettings(tx: Transaction, actorId: string, changes: Partial<Settings>) {
  const before = await readSettings(tx);
  for (const [key, value] of Object.entries(changes)) {
    const previous = before[key as keyof Settings];
    if (previous === value) continue;
    // A JSON null is a real value here, so it is stored as one.
    const stored = value === null ? JSON_NULL : value;
    await tx.insert(setting).values({ key, value: stored, updatedBy: actorId }).onConflictDoUpdate({ target: setting.key, set: { value: stored, updatedBy: actorId, updatedAt: new Date() } });
    await recordEvent(tx, { actorId, action: "setting.changed", subject: key, previous: { value: previous }, resulting: { value } });
  }
}
