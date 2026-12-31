import { calculateSpell } from "@/features/spell-construction/engine/calculateSpell";
import { parseSpellDocument } from "@/features/spell-construction/spellDocumentCodec";

export type SpellRecord = { spellLevel: string | null; manaCost: number | null };
export type SpellExtension = { skillId: number; extensionType: string; dataJson: string };

function imported(dataJson: string): SpellRecord {
  try {
    const reference = (JSON.parse(dataJson) as { spreadsheetReference?: { masteryLabel?: unknown; statedSpellCost?: unknown } }).spreadsheetReference;
    const mastery = reference?.masteryLabel, cost = reference?.statedSpellCost;
    return {
      spellLevel: typeof mastery === "string" ? mastery : null,
      manaCost: typeof cost === "number" && Number.isFinite(cost)
        ? cost
        : typeof cost === "string" && cost.trim() && Number.isFinite(Number(cost))
          ? Number(cost)
          : null,
    };
  } catch {
    return { spellLevel: null, manaCost: null };
  }
}

function constructed(dataJson: string): SpellRecord {
  try {
    const { baseSpellMastery, baseSpellManaCost } = calculateSpell(parseSpellDocument(dataJson));
    return { spellLevel: baseSpellMastery, manaCost: baseSpellManaCost };
  } catch {
    return { spellLevel: null, manaCost: null };
  }
}

/** The level and cost a Spell is learned at. An official Spell keeps the level
 * recorded with it. One made on the site gets both from its construction. */
export function spellRecords(extensions: readonly SpellExtension[]): Map<number, SpellRecord> {
  const records = new Map<number, SpellRecord>();
  for (const { skillId, extensionType, dataJson } of extensions)
    if (extensionType === "spell-import-source") records.set(skillId, imported(dataJson));
  for (const { skillId, extensionType, dataJson } of extensions)
    if (extensionType === "spell-construction" && !records.get(skillId)?.spellLevel) records.set(skillId, constructed(dataJson));
  return records;
}
