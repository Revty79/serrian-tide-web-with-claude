import "server-only";
import { and, asc, count, eq, ilike, inArray, notInArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { session as authSession, user } from "@/db/auth-schema";
import { userRole, type SerrianRole } from "@/db/authorization-schema";
import { membershipPlan, membershipTerm } from "@/db/membership-schema";
import { memberProfile, staffAssignment, staffRole, websiteOwner } from "@/db/administration-schema";
import { lockAdministratorRosterInTransaction } from "@/features/authorization/admin-roster-lock";
import { issuePasswordResetInTransaction, PASSWORD_LINK_LIFETIME_SECONDS, passwordResetLink } from "@/features/authorization/password-recovery-service";
import { publishLiveSessionRevocationInTransaction } from "@/features/authorization/live-session-revocation";
import { authorityOf, confirmPermission, ensureProfile, Refused, type Transaction } from "./core";
import { sendEmail, sendsEmail } from "../email";
import { levelOf } from "../membership/level";
import { recordEvent } from "./history";
import { isAssignable } from "./permissions";

export const requireReason = (value: unknown) => {
  const reason = typeof value === "string" ? value.trim() : "";
  if (reason.length < 3) throw new Refused("Give a short reason. It is kept in the activity history.");
  return reason.slice(0, 500);
};

/** Called by the original role service, inside its transaction and roster lock. */
export async function guardRoleChange(tx: Transaction, actorId: string, targetId: string, role: SerrianRole, enabled: boolean) {
  const actor = await authorityOf(tx, actorId), target = await authorityOf(tx, targetId);
  if (role === "admin" && !actor.permissions.has("staff.manage")) throw new Refused("Only the Website Owner can change administrator access.");
  if (role === "admin" && !enabled && target.owner) throw new Refused("The Website Owner always keeps administrator access.");
}

export async function signOutEverywhere(tx: Transaction, userId: string) {
  await tx.delete(authSession).where(eq(authSession.userId, userId));
  await publishLiveSessionRevocationInTransaction(tx, userId);
}

async function target(tx: Transaction, userId: string) {
  const [found] = await tx.select({ id: user.id, name: user.name, username: user.username, email: user.email }).from(user).where(eq(user.id, userId)).for("update");
  if (!found) throw new Refused("That account no longer exists.");
  return found;
}

export async function setAccountStatus(actorId: string, userId: string, status: "active" | "suspended", rawReason: unknown) {
  const reason = requireReason(rawReason);
  return db.transaction(async tx => {
    await lockAdministratorRosterInTransaction(tx);
    const actor = await confirmPermission(tx, actorId, "users.status"), person = await target(tx, userId), theirs = await authorityOf(tx, userId);
    if (userId === actorId) throw new Refused("You can’t suspend your own account.");
    if (theirs.owner) throw new Refused("The Website Owner’s account can’t be suspended.");
    if (theirs.roles.includes("admin") && !actor.permissions.has("staff.manage")) throw new Refused("Only the Website Owner can suspend an administrator.");
    await ensureProfile(tx, userId);
    const [profile] = await tx.select().from(memberProfile).where(eq(memberProfile.userId, userId)).for("update");
    if (profile.status === status) return;
    await tx.update(memberProfile).set({ status, statusReason: status === "active" ? "" : reason, updatedAt: new Date() }).where(eq(memberProfile.userId, userId));
    if (status !== "active") await signOutEverywhere(tx, userId);
    await recordEvent(tx, { actorId, targetId: userId, action: status === "active" ? "account.restored" : "account.suspended", subject: person.name, reason, previous: { status: profile.status }, resulting: { status } });
  });
}

export async function endSessions(actorId: string, userId: string) {
  await db.transaction(async tx => {
    const actor = await confirmPermission(tx, actorId, "users.status"), person = await target(tx, userId), theirs = await authorityOf(tx, userId);
    if ((theirs.owner || theirs.roles.includes("admin")) && userId !== actorId && !actor.permissions.has("staff.manage")) throw new Refused("Only the Website Owner can sign out an administrator.");
    await signOutEverywhere(tx, userId);
    await recordEvent(tx, { actorId, targetId: userId, action: "account.signed-out", subject: person.name });
  });
}

/**
 * For someone who can't get into their email and has no recovery code: a link to hand over in person. It opens the account to whoever has it,
 * so it is written in the history, staff accounts are left to the Website Owner, and the account's own address hears about it.
 */
export async function makePasswordLink(actorId: string, userId: string, rawReason: unknown) {
  const reason = requireReason(rawReason);
  const { email, token } = await db.transaction(async tx => {
    const actor = await confirmPermission(tx, actorId, "users.recover"), person = await target(tx, userId), theirs = await authorityOf(tx, userId);
    if (userId === actorId) throw new Refused("You are signed in. Change your own password in your Profile.");
    if (theirs.owner) throw new Refused("Nobody can make a link for the Website Owner’s account.");
    if (theirs.permissions.size && !actor.permissions.has("staff.manage")) throw new Refused("Only the Website Owner can do this for an administrator or staff.");
    if (!theirs.active) throw new Refused("Restore this account first.");
    const token = await issuePasswordResetInTransaction(tx, userId, PASSWORD_LINK_LIFETIME_SECONDS);
    await recordEvent(tx, { actorId, targetId: userId, action: "account.password-link", subject: person.name, reason });
    return { email: person.email, token };
  });
  if (sendsEmail()) void sendEmail({
    to: email, subject: "Help with your Serrian Tide account",
    lines: ["Somebody told us that they can't get into your Serrian Tide account, and an administrator made a link for them to choose a new password. It works once, for an hour.",
      "If you didn't ask for this, sign in now, change your password in your Profile, and tell us."],
  }).catch(error => console.error("An account wasn't told about its password link.", error));
  return passwordResetLink(token);
}

const ID = sql.raw(`"user"."id"`), level = levelOf(ID);
export async function findAccounts({ search = "", role, status, page = 1, size = 25 }: { search?: string; role?: string; status?: string; page?: number; size?: number }) {
  const pattern = "%" + search.trim().replace(/[\\%_]/g, "\\$&") + "%";
  const where = and(
    search.trim() ? or(ilike(user.name, pattern), ilike(user.username, pattern), ilike(user.displayUsername, pattern), ilike(user.email, pattern)) : undefined,
    role === "admin" ? inArray(user.id, db.select({ id: userRole.userId }).from(userRole).where(eq(userRole.role, "admin"))) : undefined,
    role === "none" ? notInArray(user.id, db.select({ id: userRole.userId }).from(userRole)) : undefined,
    role && !["admin", "none", "staff"].includes(role) ? and(sql`${level} = ${role}`, inArray(user.id, db.select({ id: userRole.userId }).from(userRole))) : undefined,
    role === "staff" ? inArray(user.id, db.select({ id: staffAssignment.userId }).from(staffAssignment)) : undefined,
    status === "suspended" ? eq(memberProfile.status, "suspended") : undefined,
  );
  const base = db.select({
    id: user.id, name: user.name, username: user.username, displayUsername: user.displayUsername, email: user.email, createdAt: user.createdAt,
    status: sql<string>`coalesce(${memberProfile.status}, 'active')`, lastSignInAt: memberProfile.lastSignInAt,
    owner: sql<boolean>`exists (select 1 from ${websiteOwner} where ${websiteOwner.userId} = ${user.id})`, level,
    paid: sql<string | null>`(select p.name from ${membershipTerm} t join ${membershipPlan} p on p.id = t.plan_id where t.user_id = ${ID} and t.source = 'subscription' and t.closed_at is null and t.ends_at > now() order by p.position desc limit 1)`,
  }).from(user).leftJoin(memberProfile, eq(memberProfile.userId, user.id)).where(where);
  const [{ total }] = await db.select({ total: count() }).from(user).leftJoin(memberProfile, eq(memberProfile.userId, user.id)).where(where);
  const pages = Math.max(1, Math.ceil(total / size)), current = Math.min(Math.max(1, page), pages);
  const people = await base.orderBy(asc(sql`lower(${user.name})`), asc(user.id)).limit(size).offset((current - 1) * size);
  const ids = people.map(person => person.id);
  const [roles, staff] = ids.length ? await Promise.all([
    db.select().from(userRole).where(inArray(userRole.userId, ids)),
    db.select({ userId: staffAssignment.userId, name: staffRole.name }).from(staffAssignment).innerJoin(staffRole, eq(staffRole.id, staffAssignment.roleId)).where(inArray(staffAssignment.userId, ids)),
  ]) : [[], []];
  return {
    total, pages, page: current,
    people: people.map(person => ({ ...person, roles: roles.filter(r => r.userId === person.id).map(r => r.role), staff: staff.filter(r => r.userId === person.id).map(r => r.name) })),
  };
}

/* ---------- Staff roles ---------- */

export async function listStaffRoles() {
  const [roles, assignments] = await Promise.all([
    db.select().from(staffRole).orderBy(asc(staffRole.retired), asc(sql`lower(${staffRole.name})`)),
    db.select({ roleId: staffAssignment.roleId, userId: user.id, name: user.name, username: user.username }).from(staffAssignment).innerJoin(user, eq(user.id, staffAssignment.userId)).orderBy(asc(user.name)),
  ]);
  return roles.map(role => ({ ...role, members: assignments.filter(entry => entry.roleId === role.id) }));
}

export async function saveStaffRole(actorId: string, id: string | null, input: { name: string; description: string; permissions: string[]; retired?: boolean }) {
  const name = input.name.trim().slice(0, 48), description = input.description.trim().slice(0, 300);
  if (!name) throw new Refused("Name this staff role.");
  const permissions = [...new Set(["admin.enter", ...input.permissions])];
  if (!permissions.every(isAssignable)) throw new Refused("One of these permissions can’t be part of a staff role.");
  return db.transaction(async tx => {
    await confirmPermission(tx, actorId, "staff.manage");
    const [taken] = await tx.select({ id: staffRole.id }).from(staffRole).where(sql`lower(${staffRole.name}) = lower(${name})`);
    if (taken && taken.id !== id) throw new Refused("Another staff role already uses this name.");
    const [previous] = id ? await tx.select().from(staffRole).where(eq(staffRole.id, id)).for("update") : [];
    if (id && !previous) throw new Refused("That staff role no longer exists.");
    const values = { name, description, permissions, retired: input.retired ?? false };
    const [saved] = id ? await tx.update(staffRole).set(values).where(eq(staffRole.id, id)).returning() : await tx.insert(staffRole).values(values).returning();
    await recordEvent(tx, { actorId, action: id ? "staff.role-changed" : "staff.role-created", subject: name, previous, resulting: saved });
    return saved.id;
  });
}

export async function assignStaffRole(actorId: string, username: string, roleId: string, enabled: boolean) {
  await db.transaction(async tx => {
    await confirmPermission(tx, actorId, "staff.manage");
    const [person] = await tx.select({ id: user.id, name: user.name }).from(user).where(eq(user.username, username.trim().replace(/^@/, "").toLowerCase()));
    if (!person) throw new Refused("No account has that username. Check the spelling.");
    const [role] = await tx.select().from(staffRole).where(eq(staffRole.id, roleId)).for("update");
    if (!role || (role.retired && enabled)) throw new Refused("That staff role isn’t in use.");
    const changed = enabled
      ? await tx.insert(staffAssignment).values({ userId: person.id, roleId, assignedBy: actorId }).onConflictDoNothing().returning()
      : await tx.delete(staffAssignment).where(and(eq(staffAssignment.userId, person.id), eq(staffAssignment.roleId, roleId))).returning();
    if (!changed.length) return;
    await recordEvent(tx, { actorId, targetId: person.id, action: enabled ? "staff.assigned" : "staff.removed", subject: role.name });
  });
}

/* ---------- Website Owner ---------- */

export async function ownerState() {
  const [owner] = await db.select({ id: user.id, name: user.name, username: user.username, since: websiteOwner.assignedAt }).from(websiteOwner).innerJoin(user, eq(user.id, websiteOwner.userId));
  const administrators = await db.select({ id: user.id, name: user.name, username: user.username }).from(userRole).innerJoin(user, eq(user.id, userRole.userId)).where(eq(userRole.role, "admin")).orderBy(asc(user.name));
  return { owner: owner ?? null, administrators };
}

/** A sole administrator may claim ownership. With several, use `npm run owner` on the server. */
export async function claimOwnership(actorId: string) {
  await db.transaction(async tx => {
    const administrators = await lockAdministratorRosterInTransaction(tx);
    if (administrators.length !== 1 || administrators[0] !== actorId) throw new Refused("Several accounts are administrators. Choose the Website Owner on the server: ./serrian owner username, or npm run owner -- username without Docker.");
    const inserted = await tx.insert(websiteOwner).values({ userId: actorId }).onConflictDoNothing().returning();
    if (!inserted.length) throw new Refused("This site already has a Website Owner.");
    await recordEvent(tx, { actorId, targetId: actorId, action: "owner.claimed" });
  });
}

export async function transferOwnership(actorId: string, username: string) {
  await db.transaction(async tx => {
    await lockAdministratorRosterInTransaction(tx);
    const [current] = await tx.select().from(websiteOwner).for("update");
    if (current?.userId !== actorId) throw new Refused("Only the Website Owner can hand over ownership.");
    const [next] = await tx.select({ id: user.id, name: user.name }).from(user).where(eq(user.username, username.trim().replace(/^@/, "").toLowerCase()));
    if (!next) throw new Refused("No account has that username. Check the spelling.");
    if (next.id === actorId) throw new Refused("You are already the Website Owner.");
    const theirs = await authorityOf(tx, next.id);
    if (!theirs.roles.includes("admin")) throw new Refused("Make this person an administrator first.");
    if (!theirs.active) throw new Refused("Restore this account before handing over ownership.");
    await tx.update(websiteOwner).set({ userId: next.id, assignedAt: new Date() });
    await recordEvent(tx, { actorId, targetId: next.id, action: "owner.transferred", subject: next.name });
  });
}
