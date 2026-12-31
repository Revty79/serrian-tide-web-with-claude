import "server-only";

import { and, eq } from "drizzle-orm";

import { db } from "@/db";
import { serrianRole, userRole, type SerrianRole } from "@/db/authorization-schema";
import { lockAdministratorRosterInTransaction } from "@/features/authorization/admin-roster-lock";
import { publishLiveSessionRevocationInTransaction } from "@/features/authorization/live-session-revocation";
import { publishChatDirectoryInvalidationInTransaction } from "@/features/chat/chat-live-events";
import { confirmPermission } from "@/platform/authority/core";
import { guardRoleChange } from "@/platform/authority/accounts";
import { recordEvent } from "@/platform/authority/history";

export type UserRoleTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type SetUserRoleInput = {
  targetUserId: unknown;
  requestedRole: unknown;
  enabled: unknown;
};

export async function setUserRoleInTransaction(
  tx: UserRoleTransaction,
  actingUserId: string,
  input: SetUserRoleInput,
): Promise<{ changed: boolean; role: SerrianRole; enabled: boolean }> {
  await lockAdministratorRosterInTransaction(tx);
  // Administrators, and staff who were given this right. Checked again after waiting for the lock.
  await confirmPermission(tx, actingUserId, "users.roles");

  if (
    typeof input.targetUserId !== "string"
    || typeof input.requestedRole !== "string"
    || typeof input.enabled !== "string"
  ) {
    throw new Error("Invalid role request.");
  }
  if (!serrianRole.enumValues.includes(input.requestedRole as SerrianRole)) {
    throw new Error("Invalid Serrian Tide role.");
  }

  const role = input.requestedRole as SerrianRole;
  const enabled = input.enabled === "true";
  if (input.targetUserId === actingUserId && role === "admin" && !enabled) {
    throw new Error("You cannot remove your own administrator access.");
  }

  await guardRoleChange(tx, actingUserId, input.targetUserId, role, enabled);

  const changedRows = enabled
    ? await tx
        .insert(userRole)
        .values({ userId: input.targetUserId, role })
        .onConflictDoUpdate({ target: [userRole.userId, userRole.role], set: { included: false }, setWhere: eq(userRole.included, true) })
        .returning({ userId: userRole.userId })
    : await tx
        .delete(userRole)
        .where(and(eq(userRole.userId, input.targetUserId), eq(userRole.role, role)))
        .returning({ userId: userRole.userId });

  if (changedRows.length > 0) {
    await recordEvent(tx, { actorId: actingUserId, targetId: changedRows[0]!.userId, action: enabled ? "account.access-given" : "account.access-removed", subject: role === "god" ? "G.O.D." : role });
    await publishChatDirectoryInvalidationInTransaction(tx);
    await publishLiveSessionRevocationInTransaction(tx, changedRows[0]!.userId);
  }
  return { changed: changedRows.length > 0, role, enabled };
}
