import "server-only";
import { eq } from "drizzle-orm";
import type { db } from "@/db";
import { campaignCharacter } from "@/db/realm-schema";
import { readCampaignSkillAccess } from "@/features/campaigns/campaign-skill-access-service";
import { reconcileRacialSkillAnchors } from "./character-rules";
import type { CharacterRaceAggregate, CharacterSkillAllocationDraft } from "./models";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** A Race gives its Skills from the moment someone belongs to it. The sheet
 * stores a zero-point row for each one the next time it is saved. Until then
 * they are worked out here, each with its Skill's number as a negative key. */
export async function withRaceSkillsInTransaction(
  tx: Tx,
  characterId: number,
  race: CharacterRaceAggregate | null,
  saved: CharacterSkillAllocationDraft[],
): Promise<CharacterSkillAllocationDraft[]> {
  const given = race?.skillLinks.filter((link) => (link.value ?? 0) > 0) ?? [];
  if (given.every((link) => saved.some((row) => row.skillId === link.skillId))) return saved;
  const [character] = await tx.select({ campaignId: campaignCharacter.campaignId }).from(campaignCharacter)
    .where(eq(campaignCharacter.id, characterId)).limit(1);
  if (!character) throw new Error("Character not found.");
  const { access } = await readCampaignSkillAccess(tx, character.campaignId);
  let next = -1;
  const keys = new Map<number | null, number | null>([[null, null], ...saved.map((row) => [row.draftId, row.draftId] as const)]);
  const result = [...saved];
  for (const row of reconcileRacialSkillAnchors(saved, race, [], () => next--, access)) {
    const parentDraftId = keys.get(row.parentDraftId), draftId = -row.skillId;
    if (row.draftId > 0 || parentDraftId === undefined || result.some((other) => other.draftId === draftId)) continue;
    keys.set(row.draftId, draftId);
    result.push({ ...row, draftId, parentDraftId });
  }
  return result;
}
