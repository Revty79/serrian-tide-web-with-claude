import {
  getAttributeMaximum, getAttributePointsUsed, getCreationPurchaseBudget, getRaceAttributeCap, getSkillPointsUsed, getStartingFundsSpent,
} from "./character-rules";
import { CHARACTER_ATTRIBUTE_KEYS, CHARACTER_ATTRIBUTE_LABELS, type CharacterAggregate, type CharacterDraft, type CharacterRaceAggregate, type CharacterReadiness } from "./models";

const EPSILON = 0.000001;

/** Which limits hold on a Character's sheet: the Campaign's points and the Race's maximum while it is made, only the Race's maximum afterwards, or none. */
export type SheetLimits = "creation" | "maximum" | "none";

/** By the owner's ruling of January 1, 2027 the points run out for everyone, also for a G.O.D. who makes a Character in their own Campaign.
 * Only the G.O.D. can set the limits aside, each time on purpose. NPCs never had any. */
export function sheetLimits({ god, isNpc, completed, setAside }: { god: boolean; isNpc: boolean; completed: boolean; setAside: boolean | undefined }): SheetLimits {
  if (isNpc || god && setAside) return "none";
  return completed ? "maximum" : "creation";
}

/** What a number becomes when someone asks for another one. Raising stops at the points that are left and at the most allowed.
 * Taking away always works, also from something that is already too high. */
export function holdToLimits(wanted: number, current: number, { left, most }: { left: number | null; most: number | null }): { value: number; stop: "points" | "most" | null } {
  const asked = Math.max(0, wanted);
  if (asked <= current) return { value: asked, stop: null };
  const byPoints = left === null ? Infinity : current + Math.max(0, left), byMost = most ?? Infinity;
  const value = Math.max(current, Math.min(asked, byPoints, byMost));
  return { value, stop: value >= asked ? null : byMost <= byPoints ? "most" : "points" };
}

/** How high an Attribute may be on a saved sheet. What someone has past the maximum already, for Quintessence, stays theirs. */
export const highestAllowed = (maximum: number | null, saved: number) => maximum === null ? null : Math.max(maximum, saved);

/** What keeps a draft from being saved under the limits that hold. The page stops people before it comes to this; the server asks again. */
export function describeBrokenLimit(
  limits: SheetLimits, draft: CharacterDraft, aggregate: CharacterAggregate, race: CharacterRaceAggregate | null, readiness: Pick<CharacterReadiness, "skillIssues" | "frameworkIssues">,
): string | null {
  if (limits === "none") return null;
  if (limits === "maximum") {
    for (const key of CHARACTER_ATTRIBUTE_KEYS) {
      const saved = aggregate.attributes.find(({ attributeKey }) => attributeKey === key)?.value ?? 0;
      const most = highestAllowed(getAttributeMaximum(race, key, aggregate.profile.constitutionGiven), saved);
      if (most !== null && draft.attributes[key] > most + EPSILON) return `${CHARACTER_ATTRIBUTE_LABELS[key]} stops at ${most} for this Race. Only Quintessence goes past it.`;
    }
    return null;
  }
  if (getStartingFundsSpent(draft) > getCreationPurchaseBudget(aggregate) + EPSILON) return "There are not enough starting funds for these purchases.";
  if (getAttributePointsUsed(draft) > aggregate.campaign.attributePoints + EPSILON) return "Character Attributes exceed the Campaign Attribute Point budget.";
  for (const key of CHARACTER_ATTRIBUTE_KEYS) {
    const cap = getRaceAttributeCap(race, key);
    if (cap !== null && draft.attributes[key] > cap + EPSILON) return `${key} exceeds the selected Race maximum.`;
  }
  if (getSkillPointsUsed(draft) > aggregate.campaign.skillPoints + EPSILON) return "Character Skill allocations exceed the Campaign Skill Point budget.";
  if (readiness.skillIssues.length) return `One or more Skill allocations violate Campaign rules. ${readiness.skillIssues.join(" ")}`;
  return readiness.frameworkIssues.join(" ") || null;
}
