import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { skill, skillExtension } from "@/db/skill-schema";
import { spellRecords } from "@/features/characters/spell-level";
import { readSkillWriteState, saveSkillExtensionMutations } from "@/features/skills/skill-extension-persistence";
import { lockMechanicsReferenceGraph } from "@/features/special-abilities/reference-service";
import { formatRuntimeDuration } from "@/features/active-state/active-effects";
import { modifierChange } from "@/features/mechanical-effects/summaries";
import { type AmountCorrection, amountCorrections, amountState, bonusCorrections, correctAmounts } from "@/features/spell-construction/amount-corrections";
import { rulesById } from "@/features/spell-construction/data/spellRules";
import { calculateSpell } from "@/features/spell-construction/engine/calculateSpell";
import type { EffectSelection, SpellContainer, SpellDocument } from "@/features/spell-construction/models/spell";
import { resolveProgressiveSpellForLevel } from "@/features/spell-construction/engine/progressiveSpell";
import { PRACTITIONER_LEVELS } from "@/features/spell-construction/models/rules";
import { giveGrowth, growthState, spellGrowth } from "@/features/spell-construction/spell-growth";
import { giveSides, sidedParts, sidesState, spellSides } from "@/features/spell-construction/spell-sides";
import { parseSpellDocument } from "@/features/spell-construction/spellDocumentCodec";
import { type Member, Refused } from "../authority/core";
import { recordEvent } from "../authority/history";
import { siteSkills } from "./libraries";
import { backUpNow } from "./service";

const words: Record<string, string> = { damage: "damage", healing: "healed", "transfer-life-force": "Health moved" }, steps: Record<string, (quantity: number) => string> = { buff: n => `${n * 5}% bonus`, debuff: n => `${n * 5}% penalty`, "accelerate-hasten": n => `+${n} Initiative`, "decelerate-slow": n => `−${n} Initiative` };
/** What a part does by itself in a fight. What the site can't count is shown to the G.O.D. as a condition. */
function inFight(does: EffectSelection["runtimeApplication"]) {
  if (!does) return "";
  const all = [does.effect, ...does.also ?? []], counted = all.flatMap(effect => effect.kind === "modifier.apply" ? [modifierChange(effect)] : []);
  const lasts = does.durationSource === "explicit" ? formatRuntimeDuration(does.effect.duration).label : "";
  return `In a fight: ${[...counted, ...counted.length < all.length ? ["a condition the G.O.D. sees"] : []].join(", ")}${lasts ? ` (${lasts})` : ""}`;
}
function say({ ruleId, quantity, description, damageType, damageApplication, runtimeApplication }: Omit<EffectSelection, "id">) {
  // The rules count bonuses in steps of 5%. A part that has a text says it better.
  const amount = !words[ruleId] ? description ? "" : steps[ruleId]?.(quantity) ?? "" : `${damageApplication === "weapon-hits" ? "+" : ""}${quantity} ${damageType ? damageType + " " : ""}${words[ruleId]}`;
  return [amount, description, inFight(runtimeApplication)].filter(Boolean).join(". ");
}
const besides = (modifiers: AmountCorrection["modifiers"] = []) => modifiers.map(({ ruleId, quantity }) => `${rulesById.modifiers.get(ruleId)!.name}: ${quantity} ${quantity === 1 ? "person" : "people"}`);
const lingers = (rounds?: number) => rounds ? [`Lingers ${rounds}`] : [];
/** What each level of a Spell that grows gives. */
const grows = ({ tiers = [] }: AmountCorrection) => tiers.map(({ level, changes }) => `${level}: ${changes.flatMap(change => change.kind === "set-effect" || change.kind === "add-effect" ? [say(change.effect)] : []).join(". ")}`);
const partLabel = ({ ruleId, quantity, description }: EffectSelection) => {
  const name = rulesById.effects.get(ruleId)?.name ?? ruleId, counted = ["damage", "healing", "transfer-life-force"].includes(ruleId);
  // The import described most parts with only the name of the part, some of them cut off.
  const own = description && !name.toLowerCase().startsWith(description.toLowerCase().replace(/[).]+$/, "").slice(0, 12)) ? description : "";
  return [counted ? `${name} ${quantity}` : name, own].filter(Boolean).join(": ");
};
function sheetText(dataJson: string) {
  try {
    const { sourceRows } = JSON.parse(dataJson) as { sourceRows?: { values?: Record<string, unknown> }[] }, text = sourceRows?.[0]?.values?.Effects;
    return typeof text === "string" ? text.replace(/^\s*\*\s*/gm, "").replace(/\s+/g, " ").trim() : "";
  } catch { return ""; }
}
const everyEffect = (containers: readonly SpellContainer[]): EffectSelection[] => containers.flatMap(entry => [...entry.effects, ...everyEffect(entry.children)]);
/** A later list reworded or changed parts of this Spell again, so its amounts were right before that. */
const settledSince = (spell: SpellDocument) => spellGrowth.some(entry => entry.id === spell.id && growthState(spell, entry) === "done")
  || spellSides.some(entry => entry.id === spell.id && entry.text && sidesState(spell, entry) === "done");
/** The same correction, with the parts that the list of bonuses says more about afterwards. */
const reworded = (correction: AmountCorrection): AmountCorrection => {
  const later = bonusCorrections.find(({ id }) => id === correction.id)?.parts ?? [];
  return { ...correction, parts: correction.parts.map(entry => later.find(({ part }) => part === entry.part) ?? entry) };
};
const mana = (spell: SpellDocument) => calculateSpell(spell).baseSpellManaCost;

/** The site's own Spells with these names, with what the import kept of the owner's sheet. */
const siteSpells = (names: string[]) => db.select({ skillId: skill.id, name: skill.name, extensionType: skillExtension.extensionType, dataJson: skillExtension.dataJson }).from(skill)
  .innerJoin(skillExtension, and(eq(skillExtension.skillId, skill.id), inArray(skillExtension.extensionType, ["spell-construction", "spell-import-source"])))
  .where(and(siteSkills, inArray(skill.name, names)));

/** The Spells on the list, as they are and as they would be. */
export const spellAmounts = () => compared(amountCorrections, spell => spell, settledSince);
export const spellBonuses = () => compared(bonusCorrections, prepared);
async function compared(list: readonly AmountCorrection[], ready: (spell: SpellDocument) => SpellDocument, settled: (spell: SpellDocument) => boolean = () => false) {
  const rows = await siteSpells(list.map(({ name }) => name)), sheet = spellRecords(rows.filter(({ extensionType }) => extensionType === "spell-import-source"));
  return rows.filter(({ extensionType }) => extensionType === "spell-construction").flatMap(({ skillId, name, dataJson }) => {
    let spell: SpellDocument;
    try { spell = ready(parseSpellDocument(dataJson)); } catch { return []; }
    const correction = list.find(({ id }) => id === spell.id);
    if (!correction) return [];
    const state = settled(spell) || amountState(spell, reworded(correction)) === "done" ? "done" : amountState(spell, correction);
    return [{ skillId, name, state, before: [...correction.parts.flatMap(({ was }) => was ? [say(was)] : []), ...lingers(correction.lingering?.was), ...correction.text ? [`Text: ${correction.text.was}`] : []],
      after: [...correction.parts.flatMap(({ now }) => now ? [say(now)] : []), ...besides(correction.modifiers), ...lingers(correction.lingering?.now), ...grows(correction), ...correction.text ? [`Text: ${correction.text.now}`] : []],
      mana: { before: mana(spell), after: state === "waiting" ? mana(correctAmounts(spell, correction)) : mana(spell), sheet: sheet.get(skillId)?.manaCost ?? null } }];
  }).sort((a, b) => a.name.localeCompare(b.name));
}

/** The Spells whose text says who in an area each part is for. */
export async function spellSidesReport() {
  const rows = await siteSpells(spellSides.map(({ name }) => name)), told = new Map(rows.filter(({ extensionType }) => extensionType === "spell-import-source").map(({ skillId, dataJson }) => [skillId, sheetText(dataJson)]));
  return rows.filter(({ extensionType }) => extensionType === "spell-construction").flatMap(({ skillId, name, dataJson }) => {
    let spell: SpellDocument;
    try { spell = parseSpellDocument(dataJson); } catch { return []; }
    const entry = spellSides.find(({ id }) => id === spell.id);
    if (!entry) return [];
    const parts = (sidedParts(spell, entry) ?? []).map(({ effect, affects, text }) => ({ affects, label: partLabel(text ? { ...effect, description: text.now } : effect) }));
    const reaching = (who: "allies" | "enemies" | "everyone") => parts.filter(({ affects }) => affects === who).map(({ label }) => label);
    return [{ skillId, name, state: sidesState(spell, entry), text: told.get(skillId) ?? "", allies: reaching("allies"), enemies: reaching("enemies"), everyone: reaching("everyone") }];
  }).sort((a, b) => a.name.localeCompare(b.name));
}

/** The Spell once the amounts and the sides are done, so the later lists are complete before their turn. */
function prepared(spell: SpellDocument) {
  const correction = amountCorrections.find(({ id }) => id === spell.id), sides = spellSides.find(({ id }) => id === spell.id);
  const right = correction && amountState(spell, correction) === "waiting" ? correctAmounts(spell, correction) : spell;
  return sides && sidesState(right, sides) === "waiting" ? giveSides(right, sides) : right;
}

/** The Spells whose text says they get stronger: what it says for each level, and what the Spell would do there. */
export async function spellGrowthReport() {
  const rows = await siteSpells(spellGrowth.map(({ name }) => name)), sheet = spellRecords(rows.filter(({ extensionType }) => extensionType === "spell-import-source"));
  return rows.filter(({ extensionType }) => extensionType === "spell-construction").flatMap(({ skillId, name, dataJson }) => {
    let spell: SpellDocument;
    try { spell = prepared(parseSpellDocument(dataJson)); } catch { return []; }
    const entry = spellGrowth.find(({ id }) => id === spell.id);
    if (!entry) return [];
    const state = growthState(spell, entry), grown = state === "waiting" ? giveGrowth(spell, entry) : spell;
    const levels = PRACTITIONER_LEVELS.map(level => ({ level: level as string, text: spell.progressive.milestones.find(tier => tier.level === level)?.description.replace(/[\s|]+$/, "") ?? "",
      does: everyEffect(resolveProgressiveSpellForLevel(grown, level).resolvedSpell.containers).map(say).filter(Boolean) }));
    return [{ skillId, name, state, levels, mana: { before: mana(spell), after: mana(grown), sheet: sheet.get(skillId)?.manaCost ?? null } }];
  }).sort((a, b) => a.name.localeCompare(b.name));
}

/** Backs up the site first, then corrects every Spell that is still as the import left it, or none of them. */
export const correctSpellAmounts = (member: Member, backUp?: () => Promise<string>) => correct(member, amountCorrections, spellAmounts, "system.spells-corrected", backUp);
/** What each bonus and penalty gives, and what it does in a fight. Last, because it builds on all the others. */
export const correctSpellBonuses = (member: Member, backUp?: () => Promise<string>) => correct(member, bonusCorrections, async () => {
  if ([...await spellAmounts(), ...await spellSidesReport(), ...await spellGrowthReport()].some(({ state }) => state === "waiting")) throw new Refused("Do the other Spell lists on this page first.");
  return spellBonuses();
}, "system.spell-bonuses-corrected", backUp);
const correct = (member: Member, list: readonly AmountCorrection[], report: typeof spellAmounts, action: string, backUp?: () => Promise<string>) => revise(member, async () => (await report()).filter(({ state }) => state === "waiting"), spell => {
  const correction = list.find(({ id }) => id === spell.id);
  return correction && amountState(spell, correction) === "waiting" ? correctAmounts(spell, correction) : null;
}, action, backUp);

/** The same, for who each part is for. Amounts come first, because correcting them replaces some parts. */
export const setSpellSides = (member: Member, backUp?: () => Promise<string>) => revise(member, async () => {
  if ((await spellAmounts()).some(({ state }) => state === "waiting")) throw new Refused("Correct the amounts first.");
  return (await spellSidesReport()).filter(({ state }) => state === "waiting");
}, spell => {
  const entry = spellSides.find(({ id }) => id === spell.id);
  return entry && sidesState(spell, entry) === "waiting" ? giveSides(spell, entry) : null;
}, "system.spells-sided", backUp);

/** What each level gives. It builds on the amounts and on who each part is for. */
export const setSpellGrowth = (member: Member, backUp?: () => Promise<string>) => revise(member, async () => {
  if ([...await spellAmounts(), ...await spellSidesReport()].some(({ state }) => state === "waiting")) throw new Refused("Correct the amounts first, then set allies and enemies.");
  return (await spellGrowthReport()).filter(({ state }) => state === "waiting");
}, spell => {
  const entry = spellGrowth.find(({ id }) => id === spell.id);
  return entry && growthState(spell, entry) === "waiting" ? giveGrowth(spell, entry) : null;
}, "system.spells-grown", backUp);

async function revise(member: Member, find: () => Promise<{ skillId: number; name: string }[]>, change: (spell: SpellDocument) => SpellDocument | null, action: string, backUp: () => Promise<string> = backUpNow) {
  if (!member.roles.includes("admin")) throw new Refused("Only an administrator can correct the site’s Spells.");
  const waiting = await find();
  if (!waiting.length) throw new Refused("There is nothing left to correct.");
  let backup: string;
  try { backup = await backUp(); } catch (error) {
    if (error instanceof Refused) throw error;
    console.error(error);
    throw new Refused("The backup didn’t work, so no Spell was changed. Try Back up now, further down this page, and see what it says.");
  }
  return db.transaction(async tx => {
    await lockMechanicsReferenceGraph(tx);
    for (const { skillId, name } of waiting) {
      const { root, extensions } = await readSkillWriteState(tx, skillId, true);
      const spell = parseSpellDocument(extensions.find(({ extensionType }) => extensionType === "spell-construction")!.dataJson);
      const next = change(spell);
      if (!next) throw new Refused(`${name} was changed just now, so no Spell was corrected. Reload this page and try again.`);
      await saveSkillExtensionMutations(tx, { skillId, name: root.name, classification: root.classification, actor: { userId: member.id, roles: member.roles }, previous: extensions,
        mutations: [{ operation: "upsert", extensionType: "spell-construction", schemaVersion: spell.schemaVersion, data: { ...next, modifiedAt: new Date().toISOString() } }] });
      await tx.update(skill).set({ updatedAt: new Date() }).where(eq(skill.id, skillId));
    }
    await recordEvent(tx, { actorId: member.id, action, subject: `${waiting.length} Spells`, resulting: { corrected: waiting.length, backup } });
    return waiting.length;
  });
}
