import "server-only";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import { creature, creatureAbility, creatureAttack } from "@/db/creature-schema";
import { normalizeAttackAuthoring } from "@/features/attacks/attack-authoring";
import { normalizeCreatureAbilityAuthoring } from "@/features/creatures/creature-authoring";
import { lockMechanicsReferenceGraph } from "@/features/special-abilities/reference-service";
import list from "../../../data/creatures/venom.json";
import { type Member, Refused } from "../authority/core";
import { recordEvent } from "../authority/history";
import { siteCreatures } from "./libraries";
import { backUpBefore } from "./service";

/** What the owner said a venom does, for the Creatures that were imported with only the word. */
const venoms = list.map(({ creature, attack, ability }) => ({ creature, attack: { ...attack, authoring: normalizeAttackAuthoring(attack.authoring)! }, ability: { ...ability, authoring: normalizeCreatureAbilityAuthoring(ability.authoring)! } }));

/** The site's own Creatures whose venom has no numbers yet. Someone who wrote their own on it is left alone. */
export async function waitingVenoms(from: Pick<typeof db, "select"> = db) {
  const rows = await from.select({ id: creature.id, name: creature.canonicalName, attackId: creatureAttack.id, attack: creatureAttack.attackName, key: creatureAttack.canonicalId, was: creatureAttack.specialEffect }).from(creatureAttack)
    .innerJoin(creature, eq(creature.id, creatureAttack.creatureId)).where(and(siteCreatures, inArray(creatureAttack.canonicalId, venoms.map(({ attack }) => attack.canonicalId)), isNull(creatureAttack.authoring)))
    .orderBy(asc(creature.canonicalName), asc(creatureAttack.id));
  return rows.flatMap(row => {
    const venom = venoms.find(({ attack }) => attack.canonicalId === row.key)!;
    return row.was === venom.attack.was ? [{ ...row, text: venom.ability.now }] : [];
  });
}

/** Gives the names of the Creatures whose bite now carries its venom. Fights already begun keep the Creature as it was. */
export async function setVenoms(member: Member, backUp?: () => Promise<string>) {
  if (!member.roles.includes("admin")) throw new Refused("Only an administrator can change the site’s Creatures.");
  if (!(await waitingVenoms()).length) throw new Refused("There is nothing left to set.");
  const backup = await backUpBefore("Creature", backUp);
  return db.transaction(async tx => {
    await lockMechanicsReferenceGraph(tx);
    // The backup takes a while. What someone wrote meanwhile isn't overwritten.
    const waiting = await waitingVenoms(tx);
    for (const { id, attackId, key } of waiting) {
      const { attack, ability } = venoms.find(venom => venom.attack.canonicalId === key)!, updatedAt = new Date();
      await tx.update(creatureAttack).set({ authoring: attack.authoring, specialEffect: "", updatedAt }).where(eq(creatureAttack.id, attackId));
      await tx.update(creatureAbility).set({ authoring: ability.authoring, mechanicalEffect: ability.now, updatedAt }).where(and(eq(creatureAbility.canonicalId, ability.canonicalId), isNull(creatureAbility.authoring), eq(creatureAbility.mechanicalEffect, ability.was)));
      await tx.update(creature).set({ updatedAt }).where(eq(creature.id, id));
    }
    await recordEvent(tx, { actorId: member.id, action: "system.venoms-set", subject: waiting.map(({ name }) => name).join(", "), resulting: { backup } });
    return waiting.map(({ name }) => name);
  });
}
