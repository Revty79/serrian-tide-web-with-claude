import "server-only";
import { and, asc, desc, eq, gt, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { user } from "@/db/auth-schema";
import { websiteOwner } from "@/db/administration-schema";
import { userRole } from "@/db/authorization-schema";
import { lockAdministratorRosterInTransaction } from "@/features/authorization/admin-roster-lock";
import { publishLiveSessionRevocationInTransaction } from "@/features/authorization/live-session-revocation";
import { allowance, hostingProduct, membershipPlan, membershipTerm, subscription, type Resource } from "@/db/membership-schema";
import { publishChatDirectoryInvalidationInTransaction } from "@/features/chat/chat-live-events";
import { authorityOf, confirmPermission, Refused, type Connection, type Transaction } from "../authority/core";
import type { Permission } from "../authority/permissions";
import { recordEvent } from "../authority/history";
import { readSettings } from "../authority/settings";
import { giveCreatorAccess } from "../store/fulfillment";
import { PAID_REMAINDER } from "./level";

export const RESOURCES: Record<Resource, string> = { campaigns: "Campaigns", worlds: "Worlds", storage: "Storage" };
export type Plan = typeof membershipPlan.$inferSelect;

export const listPlans = (connection: Connection = db) => connection.select().from(membershipPlan).orderBy(asc(membershipPlan.position));
export const listHosting = (connection: Connection = db) => connection.select().from(hostingProduct).orderBy(sql`case ${hostingProduct.resource} when 'campaigns' then 1 when 'worlds' then 2 else 3 end`);

/** Everyone has the Player plan. The highest level in effect counts: see level.ts for what makes one. */
export async function membershipOf(userId: string, connection: Connection = db, at?: Date) {
  // Some start times come from the database's clock and some from this server's. Something just given counts at once, whichever is behind.
  const now = at ?? new Date(), started = at ? sql`${at.toISOString()}::timestamptz` : sql`greatest(clock_timestamp(), ${now.toISOString()}::timestamptz)`;
  const plans = await listPlans(connection), player = plans.find(plan => plan.id === "player")!;
  const terms = await connection.select().from(membershipTerm).where(and(eq(membershipTerm.userId, userId), isNull(membershipTerm.closedAt), lte(membershipTerm.startsAt, started), or(isNull(membershipTerm.endsAt), gt(membershipTerm.endsAt, now))));
  const { rows: [{ owner, given }] } = await connection.execute<{ owner: boolean; given: boolean }>(sql`select exists (select 1 from ${websiteOwner} o where o.user_id = ${userId}) as owner,
    exists (select 1 from ${userRole} r where r.user_id = ${userId} and r.role = 'god' and not r.included) as given`);
  const held: { term: typeof membershipTerm.$inferSelect | null; plan: Plan }[] = terms.map(term => ({ term, plan: plans.find(plan => plan.id === term.planId)! }));
  if (given) held.push({ term: null, plan: plans.find(plan => plan.id === "god")! });
  if (owner) held.push({ term: null, plan: plans.at(-1)! });
  held.sort((a, b) => b.plan.position - a.plan.position);
  const extras = await connection.select().from(allowance).where(and(eq(allowance.userId, userId), isNull(allowance.closedAt), lte(allowance.startsAt, started), or(isNull(allowance.endsAt), gt(allowance.endsAt, now))));
  const plan = held[0]?.plan ?? player, extra = (resource: Resource) => extras.filter(entry => entry.resource === resource).reduce((sum, entry) => sum + entry.amount, 0);
  return {
    plan, term: held[0]?.term ?? null, extras, owner,
    publishing: plan.publishing || owner,
    // The Website Owner has no limits.
    limits: owner ? { campaigns: null, worlds: null, storage: null } as Record<Resource, number | null> : {
      campaigns: plan.campaigns === null ? null : plan.campaigns + extra("campaigns"),
      worlds: plan.worlds === null ? null : plan.worlds + extra("worlds"),
      storage: plan.storageBytes + extra("storage"),
    } satisfies Record<Resource, number | null>,
  };
}

/** Official artwork belongs to the site, so it never counts against the account that uploaded it. Expects `a` and `v` for the image and its version. */
export const PRIVATE_ARTWORK = sql`not exists (select 1 from artwork_collection_asset m join artwork_collection c on c.id=m.collection_id where m.asset_id=a.id and m.asset_version=v.version and c.official)`;

/**
 * Archived Campaigns and Worlds keep their storage but don't use up a place. A World made for one Campaign doesn't use a place either,
 * wherever it came from. Storage is one pool, and the same file counts once however often it is used.
 */
export async function usageOf(userId: string, connection: Connection = db): Promise<Record<Resource, number>> {
  const { rows: [row] } = await connection.execute<{ campaigns: number; worlds: number; storage: string }>(sql`select
    (select count(*)::int from campaign where created_by_user_id=${userId} and archived_at is null) as campaigns,
    (select count(*)::int from world w where w.owner_id=${userId} and w.archived_at is null and not exists (select 1 from world_campaign_continuity c where c.world_id=w.id)) as worlds,
    ((select coalesce(sum(bytes),0) from (select max(bytes) as bytes from (
        select o.value->>'sha256' as hash, (o.value->>'bytes')::bigint as bytes from atlas_asset a join atlas_asset_version v on v.asset_id=a.id cross join lateral jsonb_array_elements(v.objects) o where a.owner_id=${userId} and ${PRIVATE_ARTWORK}
        union all select f.value->>'sha256', (f.value->>'bytes')::bigint from artwork_operation p cross join lateral jsonb_each(p.stage->'files') f where p.actor_id=${userId} and p.stage->>'official' is distinct from 'true'
        union all select f.sha256, f.bytes from product_file f join product p on p.id=f.product_id where f.owner_id=${userId} and not p.official
      ) stored group by hash) once)
      + coalesce((select octet_length(image) from member_portrait where user_id=${userId}),0))::text as storage`);
  return { campaigns: row.campaigns, worlds: row.worlds, storage: Number(row.storage) };
}

/**
 * Called before a Campaign or World is created, copied or restored, and before a file is added.
 * Storage always follows the plan. Campaigns and Worlds are counted once the Website Owner turns
 * limits on. Never touches anything that already exists.
 */
export async function requireRoom(tx: Transaction, userId: string, resource: Resource, adding = 1) {
  if (resource !== "storage" && !(await readSettings(tx))["hosting.enforceLimits"]) return;
  await tx.select({ id: user.id }).from(user).where(eq(user.id, userId)).for("update");
  const [{ limits, plan }, usage] = [await membershipOf(userId, tx), await usageOf(userId, tx)];
  const limit = limits[resource];
  if (limit === null || usage[resource] + adding <= limit) return;
  throw new Refused(`Your ${plan.name} membership has no room for ${resource === "storage" ? "this. Add more storage" : `another ${resource === "worlds" ? "World" : "Campaign"}. Archive one or add more hosting`} on your Membership page. Everything you already have stays available.`);
}

/* ---------- Levels ---------- */

/** What an account can be set to in User Management. "none" can sign in but opens neither path. */
export const NO_ACCESS = "none";

/**
 * Sets an account's level by hand. It replaces whatever staff gave before. A level someone pays for is never touched,
 * so the account can't drop below it. G.O.D. and above open the G.O.D. tools; lowering someone to Player closes them,
 * and nothing they made is removed.
 */
export async function setLevel(actorId: string, userId: string, level: string) {
  return db.transaction(async tx => {
    await lockAdministratorRosterInTransaction(tx);
    const actor = await authorityOf(tx, actorId), may = (permission: Permission) => actor.permissions.has(permission);
    if (!may("users.roles") && !may("memberships.manage")) throw new Refused("Your account doesn’t have permission to do this.");
    const [person] = await tx.select({ name: user.name }).from(user).where(eq(user.id, userId)).for("update");
    if (!person) throw new Refused("That account no longer exists.");
    const before = await membershipOf(userId, tx), plans = await listPlans(tx), plan = plans.find(entry => entry.id === level);
    if (before.owner) throw new Refused("The Website Owner always has the highest level.");
    if (userId !== actorId && !may("staff.manage") && (await authorityOf(tx, userId)).roles.includes("admin")) throw new Refused("Only the Website Owner can change an administrator’s level.");
    if (!plan && level !== NO_ACCESS) throw new Refused("Choose a level.");
    if (plan && !plan.active) throw new Refused(`${plan.name} isn’t in use.`);
    const given = await tx.select({ term: membershipTerm, plan: membershipPlan }).from(membershipTerm).innerJoin(membershipPlan, eq(membershipPlan.id, membershipTerm.planId))
      // Someone who gave a membership may have left, so an empty giver alone doesn't mean it was paid for.
      .where(and(eq(membershipTerm.userId, userId), isNull(membershipTerm.closedAt), isNull(membershipTerm.subscriptionId), sql`not (${membershipTerm.grantedBy} is null and ${membershipTerm.reason} = ${PAID_REMAINDER})`));
    const touched = [...(plan ? [plan] : []), ...given.map(entry => entry.plan)].filter(entry => entry.id !== "player" && entry.id !== "god");
    if ((given.length || touched.length) && !may("memberships.manage")) throw new Refused("Your account can’t give or take away memberships.");
    if (touched.some(entry => !entry.subscribable) && !may("store.rules")) throw new Refused(`Only the Website Owner can give or take away the ${touched.find(entry => !entry.subscribable)!.name} membership.`);

    if (given.length) await tx.update(membershipTerm).set({ closedAt: new Date() }).where(inArray(membershipTerm.id, given.map(entry => entry.term.id)));
    if (touched.some(entry => entry === plan)) await tx.insert(membershipTerm).values({ userId, planId: plan!.id, source: "lifetime", grantedBy: actorId, reason: "Set in User Management" });
    const paid = await tx.select({ id: membershipTerm.id }).from(membershipTerm).where(and(eq(membershipTerm.userId, userId), isNull(membershipTerm.closedAt), eq(membershipTerm.source, "subscription"), sql`${membershipTerm.endsAt} > now()`));
    if (level === NO_ACCESS && paid.length) throw new Refused(`${person.name} pays for a membership. Suspend the account if they shouldn’t sign in.`);

    if (plan) await tx.insert(userRole).values({ userId, role: "player" }).onConflictDoNothing();
    if (level === "god") await tx.insert(userRole).values({ userId, role: "god" }).onConflictDoUpdate({ target: [userRole.userId, userRole.role], set: { included: false } });
    // Someone who was a G.O.D. before stays one if the higher membership ends.
    else if (touched.some(entry => entry === plan)) await tx.insert(userRole).values({ userId, role: "god", included: true }).onConflictDoNothing();
    else if (paid.length) await tx.update(userRole).set({ included: true }).where(and(eq(userRole.userId, userId), eq(userRole.role, "god")));
    else await tx.delete(userRole).where(and(eq(userRole.userId, userId), inArray(userRole.role, level === NO_ACCESS ? ["god", "player"] : ["god"])));

    const after = level === NO_ACCESS ? "No access" : (await membershipOf(userId, tx)).plan.name;
    await recordEvent(tx, { actorId, targetId: userId, action: "membership.level-set", subject: person.name, previous: { level: before.plan.name }, resulting: { level: after } });
    await publishChatDirectoryInvalidationInTransaction(tx);
    await publishLiveSessionRevocationInTransaction(tx, userId);
    return after;
  });
}

/** Every plan with a Campaign in it can use the G.O.D. tools, the free one included. They open when limits are on, so the plan's number holds. */
export async function openTools(userId: string) {
  await db.transaction(async tx => {
    if (!(await readSettings(tx))["hosting.enforceLimits"]) throw new Refused("Memberships haven’t started yet. Until then, staff decide who can run Campaigns.");
    if ((await membershipOf(userId, tx)).limits.campaigns === 0) throw new Refused("Your membership doesn’t include a Campaign of your own.");
    await giveCreatorAccess(tx, userId, "Opened for the Campaign in their plan");
  });
}

/* ---------- Complimentary access ---------- */

export async function grantMembership(actorId: string, userId: string, planId: string, reason: string, endsAt: Date | null) {
  await db.transaction(async tx => {
    const actor = await confirmPermission(tx, actorId, "memberships.manage");
    const [plan] = await tx.select().from(membershipPlan).where(eq(membershipPlan.id, planId));
    if (!plan || plan.id === "player") throw new Refused("Choose a membership to give.");
    if (!plan.active) throw new Refused(`${plan.name} isn’t in use.`);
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

/** Player is free for everyone, and Ascendant is only ever given. */
export const NOT_SOLD = new Set(["player", "ascendant"]);

export async function savePlan(actorId: string, id: string, input: Pick<Plan, "name" | "description" | "campaigns" | "worlds" | "storageBytes" | "publishing" | "subscribable" | "monthlyCents" | "annualCents" | "active">) {
  await db.transaction(async tx => {
    await confirmPermission(tx, actorId, "store.rules");
    const [before] = await tx.select().from(membershipPlan).where(eq(membershipPlan.id, id)).for("update");
    if (!before) throw new Refused("That plan no longer exists.");
    if (id === "player" && input.campaigns !== null && input.campaigns < 1) throw new Refused("The free plan always includes a Campaign.");
    if (input.subscribable && input.monthlyCents === null && input.annualCents === null) throw new Refused("Set a price before offering this plan.");
    const [after] = await tx.update(membershipPlan).set({ ...input, ...NOT_SOLD.has(id) && { subscribable: false, monthlyCents: null, annualCents: null }, ...id === "player" && { active: true } }).where(eq(membershipPlan.id, id)).returning();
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
