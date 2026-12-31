import "server-only";
import { and, desc, eq, ilike, lt, or, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { adminEvent } from "@/db/administration-schema";
import type { Connection } from "./core";

export type HistoryEntry = {
  actorId: string | null; targetId?: string | null; action: string; subject?: string; reason?: string;
  previous?: unknown; resulting?: unknown;
};

/** Always call inside the transaction that makes the change, so neither exists without the other. */
export async function recordEvent(tx: Connection, { actorId, targetId = null, action, subject = "", reason = "", previous, resulting }: HistoryEntry) {
  await tx.insert(adminEvent).values({ actorId, targetId, action, subject, reason, previous, resulting });
}

export const HISTORY_AREAS = {
  account: "Accounts", staff: "Staff", owner: "Owner", membership: "Memberships", store: "Shop", community: "Community", transfer: "Transfers", setting: "Settings", system: "System",
} as const;

export async function readHistory({ area, search, before, targetId, limit = 50 }: { area?: string; search?: string; before?: number; targetId?: string; limit?: number }) {
  const actor = alias(user, "actor"), target = alias(user, "target");
  const filters: (SQL | undefined)[] = [
    area && Object.hasOwn(HISTORY_AREAS, area) ? ilike(adminEvent.action, area + ".%") : undefined,
    before ? lt(adminEvent.id, before) : undefined,
    targetId ? eq(adminEvent.targetId, targetId) : undefined,
  ];
  if (search?.trim()) {
    const pattern = "%" + search.trim().replace(/[\\%_]/g, "\\$&") + "%";
    filters.push(or(ilike(adminEvent.subject, pattern), ilike(adminEvent.reason, pattern), ilike(actor.name, pattern), ilike(target.name, pattern), ilike(actor.username, pattern), ilike(target.username, pattern)));
  }
  const rows = await db.select({
    id: adminEvent.id, occurredAt: adminEvent.occurredAt, action: adminEvent.action, subject: adminEvent.subject, reason: adminEvent.reason,
    previous: adminEvent.previous, resulting: adminEvent.resulting, actor: actor.name, target: target.name,
  }).from(adminEvent).leftJoin(actor, eq(actor.id, adminEvent.actorId)).leftJoin(target, eq(target.id, adminEvent.targetId))
    .where(and(...filters)).orderBy(desc(adminEvent.id)).limit(limit + 1);
  return { rows: rows.slice(0, limit), next: rows.length > limit ? rows[limit - 1].id : null };
}
