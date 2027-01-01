import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, eq, gt, isNull, sql } from "drizzle-orm";
import { attributeScoreReference as reference } from "@/db/attribute-reference-schema";
import { campaignCharacterAttribute as attribute, campaignCharacterSkillAllocation as allocation, campaignCharacterSpellDocument as saved, campaignCharacterTableSpell as ready } from "@/db/realm-schema";
import { skill, skillExtension } from "@/db/skill-schema";
import type { ActiveHealthTransaction as Tx } from "@/features/active-state/active-health-service";
import { readActiveManaInTransaction } from "@/features/active-state/active-mana-service";
import { getCastingSystemForAllocation } from "@/features/characters/character-spell-casting";
import { canInitiateSpellCast, planSpellCast } from "@/features/characters/character-spell-runtime";
import { loadAccessEntity, loadCastSource, loadSpellTree, loadSubject, resolveCastingSystem } from "@/features/characters/character-spell-runtime-service";
import { spellFrameworkSkills } from "@/features/characters/spell-framework-skills";
import { resolveSpellRoll } from "@/features/characters/spell-roll";
import { isFighting } from "@/features/convergence/noncombat-service";
import { loadCharacterSkillLineageInputInTransaction } from "@/features/items/character-weapon-governance-service";
import { changesAtTable, openAtTable, settleAtTable } from "@/features/spell-construction/at-the-table";
import type { RawCastingCircumstanceId } from "@/features/spell-construction/data/rawCastingRules";
import { SPELL_IDENTITY_BY_TRADITION } from "@/features/spell-construction/data/spellIdentity";
import { validateSpell } from "@/features/spell-construction/engine/validateSpell";
import { SPELL_CASTING_SYSTEMS, type SpellCastingSystem, type SpellDocument } from "@/features/spell-construction/models/spell";
import { parseSpellDocument } from "@/features/spell-construction/spellDocumentCodec";
import { publishCharacterStateInvalidationInTransaction } from "@/features/tabletop-operations/tabletop-live-events";
import { anyFight } from "@/features/tabletop-battle/records";
import { rows } from "@/features/tabletop-session/authority";
import { circumstanceOf, traditionOf, type KnownSpell, type MagicOfCharacter, type NewTableSpell, type ReadySpell, type SpellTable } from "./model";

/** Someone who may cast for this Character: their Player, or the G.O.D. of their Campaign. */
async function caster(tx: Tx, userId: string, characterId: number, lock: boolean) {
  if (!Number.isSafeInteger(characterId) || characterId < 1) throw new Error("Choose a Character.");
  const entity = await loadAccessEntity(tx, characterId, userId, lock);
  if (entity.npcKind === "creature") throw new Error("A Creature uses its own Abilities, not Spells.");
  if (!canInitiateSpellCast(await loadSubject(tx, userId), entity)) throw new Error("You can't change Spells for this Character.");
  const tree = await loadSpellTree(tx, characterId);
  const pools = (await readActiveManaInTransaction(tx, characterId)).pools.flatMap(pool => pool.spellAccessLevel ? [{ ...pool, system: pool.system as SpellCastingSystem, level: pool.spellAccessLevel }] : []);
  return { entity, tree, pools };
}
type Caster = Awaited<ReturnType<typeof caster>>;

/** A choice in a fight that waits for the others is checked again when everyone has chosen. Its Spell has to be there still. */
async function notWaiting(tx: Tx, { entity: { campaignId, characterId } }: Caster) {
  const waiting = await rows(tx, sql`select 1 from tabletop_map_state where campaign_id=${campaignId} and ${anyFight} and details->>'reconciled'='false'
    and exists (select 1 from jsonb_array_elements(details->'sealed') choice where (choice->>'actor')::int=${characterId} and choice ? 'review') limit 1`);
  if (waiting.length) throw new Error("This Character's choice waits for the others in the fight. Change the Spell when everyone has chosen.");
}

async function knownSpells(tx: Tx, { entity: { characterId }, tree, pools }: Caster): Promise<KnownSpell[]> {
  const learned = await tx.select({ id: allocation.id, document: skillExtension.dataJson }).from(allocation).innerJoin(skill, and(eq(skill.id, allocation.skillId), isNull(skill.archivedAt)))
    .innerJoin(skillExtension, and(eq(skillExtension.skillId, skill.id), eq(skillExtension.extensionType, "spell-construction")))
    .where(and(eq(allocation.characterId, characterId), gt(allocation.points, 0))).orderBy(asc(skill.name), asc(allocation.id));
  const own = await tx.select({ id: saved.id, document: saved.documentJson }).from(saved).where(and(eq(saved.characterId, characterId), eq(saved.inSpellbook, true))).orderBy(asc(saved.name), asc(saved.id));
  const known = (key: string, document: unknown, allocationId?: number): KnownSpell[] => {
    let spell: SpellDocument;
    // A Spell that can't be read shows on the sheet, where it can be repaired.
    try { spell = parseSpellDocument(document); } catch { return []; }
    const system = resolveCastingSystem({ spell, allocationId }, tree, pools.map(pool => pool.system)), pool = pools.find(entry => entry.system === system);
    return pool ? [{ key, system: pool.system, level: pool.level, spell }] : [];
  };
  return [...learned.flatMap(({ id, document }) => known(`catalog:${id}`, document, id)), ...own.flatMap(({ id, document }) => known(`personal:${id}`, document))];
}

async function magicOf(tx: Tx, { entity: { characterId, campaignId }, tree, pools }: Caster): Promise<MagicOfCharacter[]> {
  const [limit] = await tx.select({ most: reference.maxSpheres }).from(reference)
    .innerJoin(attribute, and(eq(attribute.attributeKey, reference.attributeKey), sql`${reference.score} = least(100, greatest(1, floor(${attribute.value})))`)).where(and(eq(attribute.characterId, characterId), eq(attribute.attributeKey, "INT")));
  const magic: MagicOfCharacter[] = [];
  for (const { system, level, currentMana: mana, maximumMana: maximum } of pools) {
    const frameworks = await spellFrameworkSkills(tx, traditionOf(system), campaignId);
    magic.push({ system, level, mana, maximum, most: limit?.most ?? null, frameworks: frameworks.map(({ id, name }) => ({ id, name,
      has: [...new Set(tree.skillAllocations.filter(({ skillId, points }) => skillId === id && points > 0).flatMap(entry => getCastingSystemForAllocation(tree, entry.id) ?? []))] })) });
  }
  return magic;
}

async function readySpell(tx: Tx, { entity, tree, pools }: Caster): Promise<ReadySpell | null> {
  const [row] = await tx.select().from(ready).where(eq(ready.characterId, entity.characterId));
  if (!row) return null;
  const source = await loadCastSource(tx, entity.characterId, { kind: "table", tableSpellId: row.id }, tree, false);
  const system = resolveCastingSystem(source, tree, pools.map(pool => pool.system)), pool = pools.find(entry => entry.system === system);
  if (!pool) return null;
  const plan = planSpellCast({ source, caster: { characterId: entity.characterId, campaignId: entity.campaignId, name: entity.name, system: pool.system, practitionerLevel: pool.level, mana: pool },
    check: { label: source.spell.name, target: null, fromGod: false } });
  if (plan.status === "invalid") throw new Error(plan.issues[0] ?? "This Spell can't be cast.");
  const roll = resolveSpellRoll(await loadCharacterSkillLineageInputInTransaction(tx, entity.characterId), { allocationId: row.allocationId, spell: source.spell, system: pool.system })?.source;
  return { id: row.id, rolls: roll?.kind === "skill" ? roll.skillName : null, from: row.allocationId ? `catalog:${row.allocationId}` : row.savedSpellId ? `personal:${row.savedSpellId}` : null, spell: source.spell, circumstance: source.circumstance,
    mana: plan.finalManaCost, initiative: plan.finalInitiativeCost, seconds: plan.finalOutOfCombatCastingTimeSeconds, asks: plan.manualEffects.length > 0 };
}

/** What someone can change or make up, and what they have ready. */
export async function readSpellTableInTransaction(tx: Tx, userId: string, characterId: number): Promise<SpellTable> {
  const found = await caster(tx, userId, characterId, false);
  return { character: { id: characterId, name: found.entity.name }, fighting: await isFighting(tx, characterId), magic: await magicOf(tx, found), known: await knownSpells(tx, found),
    ready: await readySpell(tx, found).catch(() => null) };
}

/** Puts a Spell ready to cast, instead of the one before it. The server works out its price and what its parts do. */
export async function readyTableSpellInTransaction(tx: Tx, userId: string, { characterId, from, spell: sent }: NewTableSpell): Promise<ReadySpell> {
  const found = await caster(tx, userId, characterId, true);
  await notWaiting(tx, found);
  if (JSON.stringify(sent ?? null).length > 200_000) throw new Error("This Spell has too many parts.");
  const spell = parseSpellDocument(sent);
  const known = from === null ? null : (await knownSpells(tx, found)).find(({ key }) => key === from);
  if (known === undefined) throw new Error("Choose a Spell that this Character knows.");
  let circumstance: RawCastingCircumstanceId = "have-spell", settled: SpellDocument;
  if (known) {
    const opened = openAtTable(known.spell, known.level);
    settled = settleAtTable(spell, opened);
    if (!changesAtTable(opened, settled).length) throw new Error("Nothing is different yet. Change something, or cast the Spell itself.");
  } else {
    const system = spell.castingSystem, magic = (await magicOf(tx, found)).find(entry => entry.system === system);
    if (!system || !SPELL_CASTING_SYSTEMS.includes(system) || !magic) throw new Error("Choose a kind of magic that this Character has.");
    const tradition = traditionOf(system), { field, label } = SPELL_IDENTITY_BY_TRADITION[tradition], framework = magic.frameworks.find(({ id }) => id === spell.frameworkSkillId);
    if (!framework) throw new Error(`Choose the ${label} of this Spell.`);
    if (!spell.name.trim() || spell.name.length > 120) throw new Error("Give the Spell a name of 1 to 120 characters.");
    circumstance = circumstanceOf(magic, framework);
    settled = { ...settleAtTable(spell, null), id: `table-${randomUUID()}`, tradition, practitionerLevel: magic.level, sphere: "", discipline: "", resonance: "", [field]: framework.name };
  }
  const wrong = validateSpell(settled).issues.find(({ severity }) => severity === "ERROR");
  if (wrong) throw new Error(`${wrong.message}. ${wrong.explanation}`);
  const [kind, id] = from?.split(":") ?? [];
  await tx.delete(ready).where(eq(ready.characterId, characterId));
  await tx.insert(ready).values({ characterId, documentJson: settled, circumstance, allocationId: kind === "catalog" ? Number(id) : null, savedSpellId: kind === "personal" ? Number(id) : null });
  const made = await readySpell(tx, found);
  if (!made) throw new Error("This Spell can't be cast with the magic this Character has.");
  await publishCharacterStateInvalidationInTransaction(tx, characterId);
  return made;
}

export async function putAwayTableSpellInTransaction(tx: Tx, userId: string, characterId: number): Promise<void> {
  await notWaiting(tx, await caster(tx, userId, characterId, true));
  await tx.delete(ready).where(eq(ready.characterId, characterId));
  await publishCharacterStateInvalidationInTransaction(tx, characterId);
}
