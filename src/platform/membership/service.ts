import "server-only";
import { and, asc, desc, eq, gt, isNull, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { allowance, hostingProduct, membershipPlan, membershipTerm, subscription, type Resource } from "@/db/platform/membership";
import { confirmPermission, Refused, type Connection, type Transaction } from "../authority/core";
import { recordEvent } from "../authority/history";
import { readSettings } from "../authority/settings";
import { giveCreatorAccess } from "../store/fulfillment";

export const RESOURCES: Record<Resource, string> = { campaigns: "Campaigns", worlds: "Worlds", storage: "Storage" };
export type Plan = typeof membershipPlan.$inferSelect;

export const listPlans = (connection: Connection = db) => connection.select().from(membershipPlan).orderBy(asc(membershipPlan.position));
export const listHosting = (connection: Connection = db) => connection.select().from(hostingProduct).orderBy(sql`case ${hostingProduct.resource} when 'campaigns' then 1 when 'worlds' then 2 else 3 end`);

/** Everyone has the Player plan. The highest paid or granted plan in effect is added on top. */
export async function membershipOf(userId: string, connection: Connection = db, now = new Date()) {
  const plans = await listPlans(connection), player = plans.find(plan => plan.id === "player")!;
  const terms = await connection.select().from(membershipTerm).where(and(eq(membershipTerm.userId, userId), isNull(membershipTerm.closedAt), lte(membershipTerm.startsAt, now), or(isNull(membershipTerm.endsAt), gt(membershipTerm.endsAt, now))));
  const held = terms.map(term => ({ term, plan: plans.find(plan => plan.id === term.planId)! })).sort((a, b) => b.plan.position - a.plan.position)[0];
  const extras = await connection.select().from(allowance).where(and(eq(allowance.userId, userId), isNull(allowance.closedAt), lte(allowance.startsAt, now), or(isNull(allowance.endsAt), gt(allowance.endsAt, now))));
  const plan = held?.plan ?? player, extra = (resource: Resource) => extras.filter(entry => entry.resource === resource).reduce((sum, entry) => sum + entry.amount, 0);
  return {
    plan, term: held?.term ?? null, extras,
    publishing: plan.publishing,
    limits: {
      campaigns: plan.campaigns === null ? null : plan.campaigns + extra("campaigns"),
      worlds: plan.worlds === null ? null : plan.worlds + extra("worlds"),
      storage: plan.storageBytes + extra("storage"),
    } satisfies Record<Resource, number | null>,
  };
}

/** Archived Campaigns and Worlds keep their storage but don't use up a place. */
export async function usageOf(userId: string, connection: Connection = db): Promise<Record<Resource, number>> {
  const { rows: [row] } = await connection.execute<{ campaigns: number; worlds: number; storage: string }>(sql`select
    (select count(*)::int from campaign where created_by_user_id=${userId} and archived_at is null) as campaigns,
    (select count(*)::int from world w where w.owner_id=${userId} and w.archived_at is null and not exists (select 1 from world_campaign_continuity c where c.world_id=w.id)) as worlds,
    (coalesce((select sum(v.bytes) from atlas_asset_version v join atlas_asset a on a.id=v.asset_id where a.owner_id=${userId}),0)
      + coalesce((select sum(t.bytes) from (select distinct on (t.sha256) t.sha256, t.bytes from world_terrain_tile t join world w on w.id=t.world_id where w.owner_id=${userId}) t),0)
      + coalesce((select sum(r.bytes) from world_raster_asset r join world w on w.id=r.world_id where w.owner_id=${userId}),0)
      + coalesce((select sum(f.bytes) from platform.product_file f where f.owner_id=${userId}),0))::text as storage`);
  return { campaigns: row.campaigns, worlds: row.worlds, storage: Number(row.storage) };
}

/**
 * Called before a new Campaign or World is created, or a file is added. Does nothing until the
 * Website Owner turns limits on. Never touches anything that already exists.
 */
export async function requireRoom(tx: Transaction, userId: string, resource: Resource, adding = 1) {
  if (!(await readSettings(tx))["hosting.enforceLimits"]) return;
  await tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for("update");
  const [{ limits, plan }, usage] = [await membershipOf(userId, tx), await usageOf(userId, tx)];
  const limit = limits[resource];
  if (limit === null || usage[resource] + adding <= limit) return;
  throw new Refused(`Your ${plan.name} membership has no room for ${resource === "storage" ? "more files" : `another ${resource === "worlds" ? "World" : "Campaign"}`}. Archive one or add more hosting on your Membership page. Everything you already have stays available.`);
}

/* ---------- Complimentary access ---------- */

export async function grantMembership(actorId: string, userId: string, planId: string, reason: string, endsAt: Date | null) {
  await db.transaction(async tx => {
    const actor = await confirmPermission(tx, actorId, "memberships.manage");
    const [plan] = await tx.select().from(membershipPlan).where(eq(membershipPlan.id, planId));
    if (!plan || plan.id === "player") throw new Refused("Choose a membership to give.");
    if (!plan.subscribable && !actor.permissions.has("store.rules")) throw new Refused(`Only the Website Owner can give the ${plan.name} membership.`);
    if (endsAt && endsAt <= new Date()) throw new Refused("Choose an end date in the future.");
    const [person] = await tx.select({ name: user.name }).from(user).where(eq(user.id, userId));
    if (!person) throw new Refused("That account no longer exists.");
    await tx.insert(membershipTerm).values({ userId, planId, source: endsAt ? "complimentary" : "lifetime", endsAt, grantedBy: actorId, reason });
    await giveCreatorAccess(tx, userId);
    await recordEvent(tx, { actorId, targetId: userId, action: "membership.given", subject: plan.name, reason, resulting: { ends: endsAt?.toISOString() ?? "never" } });
  });
}
export async function endMembership(actorId: string, termId: string, reason: string) {
  await db.transaction(async tx => {
    await confirmPermission(tx, actorId, "memberships.manage");
    const [term] = await tx.select().from(membershipTerm).where(eq(membershipTerm.id, termId)).for("update");
    if (!term || term.closedAt) throw new Refused("This membership has already ended.");
    if (term.subscriptionId) throw new Refused("This membership is paid for. The member can cancel its renewal.");
    await tx.update(membershipTerm).set({ closedAt: new Date() }).where(eq(membershipTerm.id, termId));
    await recordEvent(tx, { actorId, targetId: term.userId, action: "membership.ended", subject: term.planId, reason });
  });
}
export async function grantAllowance(actorId: string, userId: string, resource: Resource, amount: number, reason: string, endsAt: Date | null) {
  if (!Number.isSafeInteger(amount) || amount < 1 || (resource !== "storage" && amount > 1000)) throw new Refused("Enter how much to add.");
  await db.transaction(async tx => {
    await confirmPermission(tx, actorId, "memberships.manage");
    await tx.insert(allowance).values({ userId, resource, amount, source: "complimentary", endsAt, grantedBy: actorId, reason });
    await recordEvent(tx, { actorId, targetId: userId, action: "membership.hosting-given", subject: RESOURCES[resource], reason, resulting: { amount } });
  });
}
export async function endAllowance(actorId: string, id: string, reason: string) {
  await db.transaction(async tx => {
    await confirmPermission(tx, actorId, "memberships.manage");
    const [entry] = await tx.update(allowance).set({ closedAt: new Date() }).where(and(eq(allowance.id, id), isNull(allowance.closedAt), isNull(allowance.subscriptionId))).returning();
    if (!entry) throw new Refused("This has already ended, or it is part of a paid subscription.");
    await recordEvent(tx, { actorId, targetId: entry.userId, action: "membership.hosting-ended", subject: RESOURCES[entry.resource], reason });
  });
}

export async function membershipRecords(userId: string) {
  const [terms, extras, subscriptions] = await Promise.all([
    db.select({ term: membershipTerm, plan: membershipPlan.name }).from(membershipTerm).innerJoin(membershipPlan, eq(membershipPlan.id, membershipTerm.planId)).where(eq(membershipTerm.userId, userId)).orderBy(desc(membershipTerm.startsAt)).limit(50),
    db.select().from(allowance).where(eq(allowance.userId, userId)).orderBy(desc(allowance.startsAt)).limit(50),
    db.select().from(subscription).where(eq(subscription.userId, userId)).orderBy(desc(subscription.createdAt)).limit(50),
  ]);
  return { terms, extras, subscriptions };
}

/* ---------- Plans and prices (Website Owner) ---------- */

export async function savePlan(actorId: string, id: string, input: Pick<Plan, "name" | "description" | "campaigns" | "worlds" | "storageBytes" | "publishing" | "subscribable" | "monthlyCents" | "annualCents" | "active">) {
  await db.transaction(async tx => {
    await confirmPermission(tx, actorId, "store.rules");
    const [before] = await tx.select().from(membershipPlan).where(eq(membershipPlan.id, id)).for("update");
    if (!before) throw new Refused("That plan no longer exists.");
    if (input.subscribable && input.monthlyCents === null && input.annualCents === null) throw new Refused("Set a price before offering this plan.");
    const [after] = await tx.update(membershipPlan).set(id === "player" ? { ...input, subscribable: false, active: true } : input).where(eq(membershipPlan.id, id)).returning();
    await recordEvent(tx, { actorId, action: "membership.plan-changed", subject: after.name, previous: before, resulting: after });
  });
}
export async function saveHosting(actorId: string, resource: Resource, units: number, monthlyCents: number | null, active: boolean) {
  if (!Number.isSafeInteger(units) || units < 1) throw new Refused("Enter how much one unit adds.");
  await db.transaction(async tx => {
    await confirmPermission(tx, actorId, "store.rules");
    const [before] = await tx.select().from(hostingProduct).where(eq(hostingProduct.resource, resource)).for("update");
    const [after] = await tx.update(hostingProduct).set({ units, monthlyCents, active }).where(eq(hostingProduct.resource, resource)).returning();
    await recordEvent(tx, { actorId, action: "membership.hosting-changed", subject: RESOURCES[resource], previous: before, resulting: after });
  });
}

/** Everyone with something above the free plan, for staff. */
export async function memberDirectory() {
  const now = new Date();
  const [terms, subscriptions, extras] = await Promise.all([
    db.select({ term: membershipTerm, plan: membershipPlan.name, name: user.name, username: user.username }).from(membershipTerm).innerJoin(membershipPlan, eq(membershipPlan.id, membershipTerm.planId)).innerJoin(user, eq(user.id, membershipTerm.userId))
      .where(and(isNull(membershipTerm.closedAt), or(isNull(membershipTerm.endsAt), gt(membershipTerm.endsAt, now)))).orderBy(asc(sql`lower(${user.name})`), desc(membershipTerm.startsAt)).limit(500),
    db.select({ subscription, plan: membershipPlan.name, name: user.name, username: user.username }).from(subscription).leftJoin(membershipPlan, eq(membershipPlan.id, subscription.planId)).innerJoin(user, eq(user.id, subscription.userId))
      .where(sql`${subscription.status} <> 'ended'`).orderBy(asc(subscription.periodEnd)).limit(500),
    db.select({ allowance, name: user.name, username: user.username }).from(allowance).innerJoin(user, eq(user.id, allowance.userId))
      .where(and(isNull(allowance.closedAt), or(isNull(allowance.endsAt), gt(allowance.endsAt, now)))).orderBy(asc(sql`lower(${user.name})`)).limit(500),
  ]);
  return { terms, subscriptions, extras };
}
