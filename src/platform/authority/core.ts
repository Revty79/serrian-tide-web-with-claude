import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { userRole, type SerrianRole } from "@/db/authorization-schema";
import { memberProfile, staffAssignment, staffRole, websiteOwner } from "@/db/administration-schema";
import { type Permission, permissionsFor } from "./permissions";

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type Connection = typeof db | Transaction;

export type Member = {
  id: string; name: string; username: string; email: string;
  roles: SerrianRole[]; owner: boolean; ownerExists: boolean; permissions: ReadonlySet<Permission>;
};

/** An error whose message is written for the person who caused it. */
export class Refused extends Error {}

export async function authorityOf(connection: Connection, userId: string) {
  // One statement, so the answer is consistent even while roles are changing.
  const { rows: [row] } = await connection.execute<{ roles: SerrianRole[]; owner: string | null; staff: string[]; status: string | null }>(sql`select
    coalesce((select array_agg(${userRole.role}::text) from ${userRole} where ${userRole.userId} = ${userId}), '{}') as roles,
    (select ${websiteOwner.userId} from ${websiteOwner}) as owner,
    coalesce((select array_agg(distinct p) from ${staffAssignment} join ${staffRole} on ${staffRole.id} = ${staffAssignment.roleId}, unnest(${staffRole.permissions}) p
      where ${staffAssignment.userId} = ${userId} and not ${staffRole.retired}), '{}') as staff,
    (select ${memberProfile.status} from ${memberProfile} where ${memberProfile.userId} = ${userId}) as status`);
  const owner = row.owner === userId;
  const active = (row.status ?? "active") === "active";
  return {
    roles: row.roles, owner, ownerExists: row.owner !== null, active,
    permissions: active ? permissionsFor({ administrator: row.roles.includes("admin"), owner, ownerExists: row.owner !== null, staff: row.staff }) : new Set<Permission>(),
  };
}

/** Check again inside the transaction, after waiting for locks. */
export async function confirmPermission(tx: Transaction, userId: string, permission: Permission) {
  const authority = await authorityOf(tx, userId);
  if (!authority.permissions.has(permission)) throw new Refused("Your account doesn’t have permission to do this.");
  return authority;
}

export async function ensureProfile(tx: Connection, userId: string) {
  await tx.insert(memberProfile).values({ userId }).onConflictDoNothing();
}
export async function accountStatus(userId: string) {
  const [row] = await db.select({ status: memberProfile.status }).from(memberProfile).where(eq(memberProfile.userId, userId));
  return row?.status ?? "active";
}
