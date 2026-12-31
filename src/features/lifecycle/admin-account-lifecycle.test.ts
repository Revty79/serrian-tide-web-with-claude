import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  assertExactAccountDeletionConfirmation,
  getAccountDeletionConfirmation,
  getAccountDeletionProhibitions,
  parseAccountDeletionUserId,
  parseRequiredAccountDeletionReason,
} from "./admin-account-lifecycle-policy";
import { FORGOTTEN, KEPT, REMOVED } from "./account-records";
import { currentMigrationSnapshotName } from "../../../tests/fixtures/current-migration-snapshot";

const { tables } = JSON.parse(readFileSync(`drizzle/meta/${currentMigrationSnapshotName()}`, "utf8")) as {
  tables: Record<string, { name: string; foreignKeys: Record<string, { tableTo: string; columnsFrom: string[]; onDelete?: string }> }>;
};
const database = readFileSync("drizzle/0000_serrian_tide.sql", "utf8");
const serviceSource = readFileSync(
  "src/features/lifecycle/admin-account-lifecycle-service.ts",
  "utf8",
);
const adminRosterLockSource = readFileSync(
  "src/features/authorization/admin-roster-lock.ts",
  "utf8",
);
const userRoleServiceSource = readFileSync(
  "src/features/authorization/user-role-service.ts",
  "utf8",
);
const userRoleActionsSource = readFileSync(
  "src/app/admin/users/actions.ts",
  "utf8",
);

test("every link to an account has a decision, and the database agrees with it", () => {
  const links = new Map<string, string | undefined>(Object.values(tables).flatMap(table => Object.values(table.foreignKeys)
    .filter(key => key.tableTo === "user").map(key => [`${table.name}.${key.columnsFrom[0]}`, key.onDelete] as const)));
  const decided = [...Object.keys(REMOVED), ...Object.keys(FORGOTTEN), ...Object.keys(KEPT)];
  assert.deepEqual([...decided].sort(), [...links.keys()].sort());
  assert.equal(new Set(decided).size, decided.length, "each link has one decision");
  for (const link of Object.keys(REMOVED)) assert.equal(links.get(link), "cascade", link);
  for (const link of Object.keys(FORGOTTEN)) assert.equal(links.get(link), "set null", link);
});

test("Characters, Campaigns, Worlds, purchases and history always stop a deletion", () => {
  // The database alone would remove or blank these.
  for (const link of ["campaign_character.player_user_id", "campaign_invitation.recipient", "site_appearance_setting.updated_by_user_id"]) assert.ok(link in KEPT, link);
  for (const link of ["campaign.created_by_user_id", "world.owner_id", "world_pixel_map_version.author_id", "store_order.user_id", "entitlement.user_id"]) assert.ok(link in KEPT, link);
});

test("account inputs require an exact User ID, reason, and DELETE-email confirmation", () => {
  assert.equal(parseAccountDeletionUserId("user-2"), "user-2");
  assert.throws(() => parseAccountDeletionUserId(""), /valid User account/);
  assert.throws(() => parseAccountDeletionUserId("   "), /valid User account/);
  assert.equal(
    parseRequiredAccountDeletionReason("  Duplicate registration  "),
    "Duplicate registration",
  );
  assert.throws(() => parseRequiredAccountDeletionReason(""), /reason is required/);
  assert.throws(() => parseRequiredAccountDeletionReason("x".repeat(1001)), /1,000/);

  assert.equal(
    getAccountDeletionConfirmation("player@example.com"),
    "DELETE player@example.com",
  );
  assert.doesNotThrow(() => assertExactAccountDeletionConfirmation(
    "player@example.com",
    "DELETE player@example.com",
  ));
  for (const invalid of [
    "player@example.com",
    "delete player@example.com",
    "DELETE PLAYER@EXAMPLE.COM",
    "DELETE player@example.com ",
  ]) {
    assert.throws(
      () => assertExactAccountDeletionConfirmation("player@example.com", invalid),
      /Type exactly/,
    );
  }
});

test("self deletion and deletion of the last administrator are prohibited", () => {
  assert.deepEqual(getAccountDeletionProhibitions({
    actingUserId: "admin-1",
    targetUserId: "admin-1",
    targetIsAdministrator: true,
    activeAdministratorCount: 1,
  }), [
    "Administrators cannot delete their own account.",
    "The last administrator account cannot be deleted.",
  ]);
  assert.deepEqual(getAccountDeletionProhibitions({
    actingUserId: "admin-1",
    targetUserId: "admin-2",
    targetIsAdministrator: true,
    activeAdministratorCount: 2,
  }), []);
});

test("a sign-in token can never be saved for a deleted account", () => {
  assert.match(database, /BEFORE INSERT OR UPDATE OF value ON public\.verification/);
  assert.match(database, /FROM public\."user"[\s\S]*?WHERE "id" = NEW\."value"[\s\S]*?FOR KEY SHARE/);
  assert.match(database, /FROM public\."lifecycle_audit_event"[\s\S]*?"entity_kind" = 'user-account'[\s\S]*?"action" = 'delete'[\s\S]*?"target_id" = NEW\."value"/);
});

test("the server-only service reloads Admin authority and serializes destructive checks", () => {
  assert.match(serviceSource, /^import "server-only";/);
  assert.match(serviceSource, /export async function previewAdminAccountDeletion/);
  assert.match(serviceSource, /export async function permanentlyDeleteAdminAccount/);
  assert.match(serviceSource, /lockAdministratorRosterInTransaction\(tx\)/);
  assert.match(adminRosterLockSource, /from user_role\s+where role = 'admin'[\s\S]*?for update/);
  assert.match(adminRosterLockSource, /pg_advisory_xact_lock\(19372026, 1\)/);
  assert.match(serviceSource, /from "user"[\s\S]*?order by id\s+for update/);
  assert.doesNotMatch(serviceSource, /lock table "verification"/);
  assert.match(serviceSource, /activeAdministratorIds\.includes\(actingUserId\)/);
  const lockedContextStart = serviceSource.indexOf("async function loadLockedDeletionContext");
  const lockedContextEnd = serviceSource.indexOf(
    "export async function previewAdminAccountDeletion",
    lockedContextStart,
  );
  const lockedContext = serviceSource.slice(lockedContextStart, lockedContextEnd);
  assert.ok(
    lockedContext.indexOf("activeAdministratorIds.includes(actingUserId)")
      < lockedContext.indexOf("where id = ${actingUserId} or id = ${targetUserId}"),
    "a non-Admin actor must be rejected before target identity lookup",
  );
  assert.doesNotMatch(serviceSource, /input\.(?:roles|isAdmin|dependencies|blockers)/);
});

test("role mutation shares the account-deletion lock and reauthorizes after acquiring it", () => {
  const actionStart = userRoleActionsSource.indexOf("export async function setUserRole");
  const actionEnd = userRoleActionsSource.indexOf(
    "export async function deleteAdminAccount",
    actionStart,
  );
  const actionBlock = userRoleActionsSource.slice(actionStart, actionEnd);
  // Giving access is a right that staff can hold too, so the check names the right instead of the Admin role.
  const preliminaryIndex = actionBlock.indexOf('requireMember("users.roles")');
  assert.ok(
    preliminaryIndex >= 0 && preliminaryIndex < actionBlock.indexOf("db.transaction"),
    "a role request without that right must be rejected before it can contend on the roster lock",
  );

  assert.match(
    adminRosterLockSource,
    /export async function assertPreliminaryAdministratorAccess[\s\S]*?\.where\(and\(eq\(userRole\.userId, actingUserId\), eq\(userRole\.role, "admin"\)\)\)/,
  );
  const lockIndex = userRoleServiceSource.indexOf(
    "lockAdministratorRosterInTransaction(tx)",
  );
  const authorizationIndex = userRoleServiceSource.indexOf(
    'confirmPermission(tx, actingUserId, "users.roles")',
  );
  // Only the Website Owner may give or take the Admin role itself.
  const administratorIndex = userRoleServiceSource.indexOf("guardRoleChange(tx, actingUserId");
  const writeIndex = userRoleServiceSource.indexOf("const changedRows");
  assert.ok(lockIndex >= 0);
  assert.ok(lockIndex < authorizationIndex);
  assert.ok(authorizationIndex < administratorIndex);
  assert.ok(administratorIndex < writeIndex);
});

test("permanent deletion gates twice, rechecks every dependency, audits, and cleans only allowlisted rows", () => {
  const deleteStart = serviceSource.indexOf(
    "export async function permanentlyDeleteAdminAccount",
  );
  const deleteBlock = serviceSource.slice(deleteStart);
  assert.equal(
    (deleteBlock.match(/assertPermanentDeletionEnabled\(\)/g) ?? []).length,
    2,
  );
  assert.ok(
    deleteBlock.indexOf("await assertPreliminaryAdministratorAccess(actingUserId)")
      < deleteBlock.indexOf("assertPermanentDeletionEnabled()"),
    "the actor must prove current Admin authority before feature-gate or input disclosure",
  );
  assert.ok(
    deleteBlock.indexOf("assertPermanentDeletionEnabled()")
      < deleteBlock.indexOf("db.transaction"),
  );
  assert.ok(
    deleteBlock.lastIndexOf("assertPermanentDeletionEnabled()")
      > deleteBlock.indexOf("db.transaction"),
  );
  assert.match(deleteBlock, /collectDependencies\(tx, targetUserId\)/);
  assert.doesNotMatch(deleteBlock, /lockVerificationWritesForDeletion/);
  assert.match(deleteBlock, /preview\.blockers\.length > 0/);
  assert.match(deleteBlock, /entityKind: "user-account"/);
  assert.match(deleteBlock, /ownerUserIdSnapshot: preview\.target\.id/);
  assert.ok(
    deleteBlock.indexOf("tx.insert(lifecycleAuditEvent)")
      < deleteBlock.indexOf("deleteCleanupRows(tx, targetUserId)"),
  );
  assert.match(deleteBlock, /testSeam\.afterDelete/);
  assert.match(
    deleteBlock,
    /publishChatDirectoryInvalidationInTransaction\(tx\)/,
  );

  const cleanupStart = serviceSource.indexOf("async function deleteCleanupRows");
  const cleanupEnd = serviceSource.indexOf(
    "export async function permanentlyDeleteAdminAccount",
    cleanupStart,
  );
  const cleanupBlock = serviceSource.slice(cleanupStart, cleanupEnd);
  for (const table of [
    "session",
    "account",
    "verification",
    "chatRoomMember",
    "campaignPlayer",
    "userRole",
  ]) {
    assert.match(cleanupBlock, new RegExp(`tx\\.delete\\(${table}\\)`));
  }
  assert.match(cleanupBlock, /eq\(verification\.value, targetUserId\)/);
  assert.doesNotMatch(
    cleanupBlock,
    /campaignCharacter|lifecycleAuditEvent|chatMessage|siteAppearanceSetting/,
    "retained records and appearance attribution must never enter destructive cleanup",
  );
});
