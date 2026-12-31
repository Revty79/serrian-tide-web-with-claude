import "server-only";
import { randomInt } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import type { db } from "@/db";
import { campaign } from "@/db/campaign-schema";
import { campaignCharacter, campaignCharacterProfile } from "@/db/realm-schema";
import { fatePointsFromRoll } from "./fate-points";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** One roll for each Character, kept with it. The caller has already checked who may do this. */
export async function rollFatePointsInTransaction(tx: Transaction, characterId: number): Promise<{ fateRoll: number; fatePoints: number }> {
  const [profile] = await tx.select({ rolled: campaignCharacterProfile.fateRoll, completed: campaignCharacterProfile.creationCompletedAt })
    .from(campaignCharacterProfile).where(eq(campaignCharacterProfile.characterId, characterId)).for("update");
  const [setup] = await tx.select({ method: campaign.fatePointMethod, share: campaign.fatePointShare, rounding: campaign.fatePointRounding })
    .from(campaignCharacter).innerJoin(campaign, eq(campaign.id, campaignCharacter.campaignId))
    .where(and(eq(campaignCharacter.id, characterId), isNull(campaignCharacter.archivedAt), isNull(campaign.archivedAt)));
  if (!profile || !setup) throw new Error("Character not found.");
  if (setup.method !== "Rolled" || !setup.share) throw new Error("This Campaign does not roll Fate Points here.");
  if (profile.completed) throw new Error("This Character is already finished.");
  if (profile.rolled !== null) throw new Error("Fate Points were already rolled for this Character.");
  const fateRoll = randomInt(1, 11), fatePoints = fatePointsFromRoll(fateRoll, setup.share, setup.rounding);
  await tx.update(campaignCharacterProfile).set({ fateRoll, fatePoints, updatedAt: new Date() }).where(eq(campaignCharacterProfile.characterId, characterId));
  return { fateRoll, fatePoints };
}
