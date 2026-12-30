import "server-only";
import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { item } from "@/db/item-schema";
import { worldContinuityPreview } from "@/db/world-continuity-schema";
import { continuityConfigSchema } from "@/features/worlds/world-continuity";
import { worldContentHash } from "@/features/worlds/world-continuity-codec";
import { snapshotUsageDependencies } from "@/features/worlds/world-continuity-service";
import type { WorldTransaction } from "@/features/worlds/world-access-service";
import { WorldError } from "@/features/worlds/world-errors";
import { authorizedSourceRelease, createSourceReleaseInTransaction, sourceReleaseRows } from "@/features/worlds/world-source-release-service";
import { checkWorldUsageDependencies } from "@/features/worlds/world-usage-dependencies";
import { assertWorldUsage } from "@/features/worlds/world-usage-service";
import { type StartCheck, type WorldStart, worldStartSchema } from "./library";

/** The version of the World a Campaign copies: the one that was picked, or the World as it is right now. */
async function versionFor(tx: WorldTransaction, userId: string, start: WorldStart) {
  if (start.releaseId) return start.releaseId;
  const { source } = await assertWorldUsage(tx, userId, start.worldId);
  if (source !== "owner" && source !== "system-canon") throw new WorldError("Choose one of the versions this World’s creator shared.", 409);
  const release = await createSourceReleaseInTransaction(tx, userId, { requestId: start.requestId, worldId: start.worldId, timelineId: start.timelineId, scope: source === "owner" && start.protectedContent ? "protected" : "ordinary", published: source !== "owner", confirm: true });
  return release.id;
}
async function reviewed(tx: WorldTransaction, userId: string, start: WorldStart, campaignId: number | null) {
  const { release, authority } = await authorizedSourceRelease(tx, userId, await versionFor(tx, userId, start));
  if (release.worldId !== start.worldId || release.timelineId !== start.timelineId) throw new WorldError("That version belongs to another World or timeline. Choose the World again.", 409);
  const rows = await sourceReleaseRows(tx, release.id);
  return { release, authority, rows, dependencies: await checkWorldUsageDependencies(tx, userId, campaignId, snapshotUsageDependencies(rows)) };
}

class CheckedOnly extends Error {}
/** Tries the copy and undoes it, so a problem is known before the Campaign form is filled in. */
export async function checkWorldStart(userId: string, input: unknown): Promise<StartCheck> {
  const start = worldStartSchema.parse(input);
  let result: StartCheck = { records: 0, problems: [] };
  try {
    await db.transaction(async tx => {
      const { rows, dependencies } = await reviewed(tx, userId, start, null), blocked = dependencies.filter(row => row.problem);
      const items = blocked.filter(row => row.kind === "item"), pictures = blocked.filter(row => row.kind === "asset").length, others = blocked.length - items.length - pictures;
      // Only the names of the member's own items are given. Someone else's private items are just counted.
      const known = items.length ? await tx.select({ name: item.name, owner: item.createdByUserId }).from(item).where(inArray(item.id, items.map(row => Number(row.id)))) : [];
      const names = known.filter(row => row.owner === userId).map(row => row.name).slice(0, 5);
      result = { records: rows.length, problems: [
        ...(items.length ? [`${items.length === 1 ? "An item" : `${items.length} items`} sold in its shops can’t be used here${names.length ? ` (${names.join(", ")}${items.length > names.length ? " and more" : ""})` : ""}.`] : []),
        ...(pictures ? [`${pictures === 1 ? "A picture" : `${pictures} pictures`} on its maps can’t be used here yet.`] : []),
        ...(others ? [`${others === 1 ? "A library record" : `${others} library records`} it uses can’t be used here.`] : []),
      ] };
      throw new CheckedOnly();
    });
  } catch (error) { if (!(error instanceof CheckedOnly)) throw error; }
  return result;
}
/** Runs inside the Campaign's own creation, so either both exist afterwards or neither does. */
export async function prepareWorldStart(tx: WorldTransaction, userId: string, start: WorldStart, campaignId: number) {
  const { release, authority, rows } = await reviewed(tx, userId, start, campaignId);
  const { requestId, releaseId: _, protectedContent: __, ...rest } = start; void _; void __;
  const config = continuityConfigSchema.parse({ ...rest, releaseId: release.id });
  await tx.insert(worldContinuityPreview).values({ id: requestId, actorId: userId, campaignId, releaseId: release.id, config, entitlement: authority, inputHash: worldContentHash({ campaignId, config }), summary: { campaignCreation: true, counts: release.counts, records: rows.length, existing: { towns: 0, shops: 0, npcs: 0, contexts: 0, homeRevision: 0 }, createsGameplay: false } });
}
