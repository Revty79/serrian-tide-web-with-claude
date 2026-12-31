import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { skill, skillExtension } from "@/db/skill-schema";
import { spellRecords } from "@/features/characters/spell-level";
import { readSkillWriteState, saveSkillExtensionMutations } from "@/features/skills/skill-extension-persistence";
import { lockMechanicsReferenceGraph } from "@/features/special-abilities/reference-service";
import { type AmountCorrection, amountCorrections, amountState, correctAmounts } from "@/features/spell-construction/amount-corrections";
import { rulesById } from "@/features/spell-construction/data/spellRules";
import { calculateSpell } from "@/features/spell-construction/engine/calculateSpell";
import type { EffectSelection, SpellDocument } from "@/features/spell-construction/models/spell";
import { giveSides, sidedParts, sidesState, spellSides } from "@/features/spell-construction/spell-sides";
import { parseSpellDocument } from "@/features/spell-construction/spellDocumentCodec";
import { type Member, Refused } from "../authority/core";
import { recordEvent } from "../authority/history";
import { siteSkills } from "./libraries";
import { backUpNow } from "./service";

const words: Record<string, string> = { damage: "damage", healing: "healed", "transfer-life-force": "Health moved" }, percent: Record<string, string> = { buff: "bonus", debuff: "penalty" };
function say({ ruleId, quantity, description, damageType, damageApplication }: Omit<EffectSelection, "id">) {
  // The rules count bonuses in steps of 5%. A part that has a text says it better.
  const amount = !words[ruleId] ? percent[ruleId] && !description ? `${quantity * 5}% ${percent[ruleId]}` : "" : `${damageApplication === "weapon-hits" ? "+" : ""}${quantity} ${damageType ? damageType + " " : ""}${words[ruleId]}`;
  return [amount, description].filter(Boolean).join(". ");
}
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
const mana = (spell: SpellDocument) => calculateSpell(spell).baseSpellManaCost;

/** The site's own Spells with these names, with what the import kept of the owner's sheet. */
const siteSpells = (names: string[]) => db.select({ skillId: skill.id, name: skill.name, extensionType: skillExtension.extensionType, dataJson: skillExtension.dataJson }).from(skill)
  .innerJoin(skillExtension, and(eq(skillExtension.skillId, skill.id), inArray(skillExtension.extensionType, ["spell-construction", "spell-import-source"])))
  .where(and(siteSkills, inArray(skill.name, names)));

/** The Spells on the list, as they are and as they would be. */
export async function spellAmounts() {
  const rows = await siteSpells(amountCorrections.map(({ name }) => name)), sheet = spellRecords(rows.filter(({ extensionType }) => extensionType === "spell-import-source"));
  return rows.filter(({ extensionType }) => extensionType === "spell-construction").flatMap(({ skillId, name, dataJson }) => {
    let spell: SpellDocument;
    try { spell = parseSpellDocument(dataJson); } catch { return []; }
    const correction = amountCorrections.find(({ id }) => id === spell.id);
    if (!correction) return [];
    const state = amountState(spell, correction);
    return [{ skillId, name, state, before: [...correction.parts.flatMap(({ was }) => was ? [say(was)] : []), ...correction.text ? [`Text: ${correction.text.was}`] : []],
      after: [...correction.parts.flatMap(({ now }) => now ? [say(now)] : []), ...grows(correction), ...correction.text ? [`Text: ${correction.text.now}`] : []],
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
    const parts = (sidedParts(spell, entry) ?? []).map(({ effect, affects }) => ({ affects, label: partLabel(effect) }));
    return [{ skillId, name, state: sidesState(spell, entry), text: told.get(skillId) ?? "", allies: parts.filter(({ affects }) => affects === "allies").map(({ label }) => label), enemies: parts.filter(({ affects }) => affects === "enemies").map(({ label }) => label) }];
  }).sort((a, b) => a.name.localeCompare(b.name));
}

/** Backs up the site first, then corrects every Spell that is still as the import left it, or none of them. */
export const correctSpellAmounts = (member: Member, backUp?: () => Promise<string>) => revise(member, async () => (await spellAmounts()).filter(({ state }) => state === "waiting"), spell => {
  const correction = amountCorrections.find(({ id }) => id === spell.id);
  return correction && amountState(spell, correction) === "waiting" ? correctAmounts(spell, correction) : null;
}, "system.spells-corrected", backUp);

/** The same, for who each part is for. Amounts come first, because correcting them replaces some parts. */
export const setSpellSides = (member: Member, backUp?: () => Promise<string>) => revise(member, async () => {
  if ((await spellAmounts()).some(({ state }) => state === "waiting")) throw new Refused("Correct the amounts first.");
  return (await spellSidesReport()).filter(({ state }) => state === "waiting");
}, spell => {
  const entry = spellSides.find(({ id }) => id === spell.id);
  return entry && sidesState(spell, entry) === "waiting" ? giveSides(spell, entry) : null;
}, "system.spells-sided", backUp);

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
