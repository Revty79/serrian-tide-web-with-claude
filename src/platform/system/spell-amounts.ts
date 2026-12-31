import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { skill, skillExtension } from "@/db/skill-schema";
import { spellRecords } from "@/features/characters/spell-level";
import { readSkillWriteState, saveSkillExtensionMutations } from "@/features/skills/skill-extension-persistence";
import { lockMechanicsReferenceGraph } from "@/features/special-abilities/reference-service";
import { type AmountCorrection, amountCorrections, amountState, correctAmounts } from "@/features/spell-construction/amount-corrections";
import { calculateSpell } from "@/features/spell-construction/engine/calculateSpell";
import type { SpellDocument } from "@/features/spell-construction/models/spell";
import { parseSpellDocument } from "@/features/spell-construction/spellDocumentCodec";
import { type Member, Refused } from "../authority/core";
import { recordEvent } from "../authority/history";
import { siteSkills } from "./libraries";
import { backUpNow } from "./service";

const words = { damage: "damage", healing: "healed", "transfer-life-force": "Health moved", buff: "bonus", debuff: "penalty" };
type Part = NonNullable<AmountCorrection["parts"][number]["now"]>;
function say({ ruleId, quantity, description, damageType, damageApplication }: Omit<Part, "description"> & { description?: string }) {
  const amount = ruleId === "buff" || ruleId === "debuff" ? "" : `${damageApplication === "weapon-hits" ? "+" : ""}${quantity} ${damageType ? damageType + " " : ""}${words[ruleId]}`;
  return [amount, description].filter(Boolean).join(". ");
}
const mana = (spell: SpellDocument) => calculateSpell(spell).baseSpellManaCost;

/** The site's own Spells on the list, as they are and as they would be. */
export async function spellAmounts() {
  const rows = await db.select({ skillId: skill.id, name: skill.name, extensionType: skillExtension.extensionType, dataJson: skillExtension.dataJson }).from(skill)
    .innerJoin(skillExtension, and(eq(skillExtension.skillId, skill.id), inArray(skillExtension.extensionType, ["spell-construction", "spell-import-source"])))
    .where(and(siteSkills, inArray(skill.name, amountCorrections.map(({ name }) => name))));
  const sheet = spellRecords(rows.filter(({ extensionType }) => extensionType === "spell-import-source"));
  return rows.filter(({ extensionType }) => extensionType === "spell-construction").flatMap(({ skillId, name, dataJson }) => {
    let spell: SpellDocument;
    try { spell = parseSpellDocument(dataJson); } catch { return []; }
    const correction = amountCorrections.find(({ id }) => id === spell.id);
    if (!correction) return [];
    const state = amountState(spell, correction);
    return [{ skillId, name, state, before: correction.parts.flatMap(({ was }) => was ? [say(was)] : []), after: correction.parts.flatMap(({ now }) => now ? [say(now)] : []),
      mana: { before: mana(spell), after: state === "waiting" ? mana(correctAmounts(spell, correction)) : mana(spell), sheet: sheet.get(skillId)?.manaCost ?? null } }];
  }).sort((a, b) => a.name.localeCompare(b.name));
}

/** Backs up the site first, then corrects every Spell that is still as the import left it, or none of them. */
export async function correctSpellAmounts(member: Member, backUp: () => Promise<string> = backUpNow) {
  if (!member.roles.includes("admin")) throw new Refused("Only an administrator can correct the site’s Spells.");
  const waiting = (await spellAmounts()).filter(({ state }) => state === "waiting");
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
      const correction = amountCorrections.find(({ id }) => id === spell.id);
      if (!correction || amountState(spell, correction) !== "waiting") throw new Refused(`${name} was changed just now, so no Spell was corrected. Reload this page and try again.`);
      await saveSkillExtensionMutations(tx, { skillId, name: root.name, classification: root.classification, actor: { userId: member.id, roles: member.roles }, previous: extensions,
        mutations: [{ operation: "upsert", extensionType: "spell-construction", schemaVersion: spell.schemaVersion, data: { ...correctAmounts(spell, correction), modifiedAt: new Date().toISOString() } }] });
      await tx.update(skill).set({ updatedAt: new Date() }).where(eq(skill.id, skillId));
    }
    await recordEvent(tx, { actorId: member.id, action: "system.spells-corrected", subject: `${waiting.length} Spells`, resulting: { corrected: waiting.length, backup } });
    return waiting.length;
  });
}
