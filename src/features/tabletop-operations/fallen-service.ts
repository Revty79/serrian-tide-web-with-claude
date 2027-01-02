import "server-only";
import { and, eq, gt, inArray } from "drizzle-orm";
import type { db } from "@/db";
import { campaignCharacter, campaignCharacterActiveHealth, campaignCreatureNpcProfile } from "@/db/realm-schema";
import { isFighting } from "@/features/convergence/noncombat-service";
import { Refusal } from "@/features/tabletop-session/refusal";
import { readOwnBody } from "./combat-damage-outcome-service";
import { combatHealthOutcome } from "./combat-health-outcome";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type Fallen = { id: number; name: string; state: "dead" | "unconscious" | "limb"; reason: string };

/** Who of these is dead, unconscious or has a limb they can't use, by the Health on their sheets and the rule that fights use.
 * Nobody who is in a fight is listed. It keeps its own record: Spells can hold someone up there, and the G.O.D. can rule otherwise. */
export async function readFallen(tx: Transaction, characters: readonly number[]): Promise<Fallen[]> {
  const ids = characters.filter((id) => id > 0);
  if (!ids.length) return [];
  const hurt = await tx.select({ id: campaignCharacter.id, name: campaignCharacter.name, npcKind: campaignCharacter.npcKind, snapshot: campaignCreatureNpcProfile.currentSnapshotJson })
    .from(campaignCharacter).innerJoin(campaignCharacterActiveHealth, eq(campaignCharacterActiveHealth.characterId, campaignCharacter.id))
    .leftJoin(campaignCreatureNpcProfile, eq(campaignCreatureNpcProfile.characterId, campaignCharacter.id))
    .where(and(inArray(campaignCharacter.id, ids), gt(campaignCharacterActiveHealth.totalDamage, 0))).orderBy(campaignCharacter.name);
  const fallen: Fallen[] = [];
  for (const { id, name, npcKind, snapshot } of hurt) {
    const { dead, unconscious, limbs, reason } = combatHealthOutcome(await readOwnBody(tx, id, npcKind, snapshot), null);
    if (!dead && !unconscious && !limbs.length || await isFighting(tx, id, true)) continue;
    if (dead || unconscious) fallen.push({ id, name, state: dead ? "dead" : "unconscious", reason });
    else fallen.push({ id, name, state: "limb", reason: limbs.map((limb) => limb.name + " disabled").join(", ") });
  }
  return fallen;
}

/** Outside a fight nobody walks, casts or uses things while they are unconscious or dead. What happens to them is for the G.O.D. */
export async function assertOnTheirFeet(tx: Transaction, character: number): Promise<void> {
  const down = (await readFallen(tx, [character])).find(({ state }) => state !== "limb");
  if (down) throw new Refusal(`${down.name} is ${down.state} and can’t do that. The G.O.D. says what happens next.`);
}
