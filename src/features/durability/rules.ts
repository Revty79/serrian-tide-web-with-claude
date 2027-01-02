import type { IncomingEffectResolution } from "@/features/incoming-effects/models";
import { projectileWeaponFamily } from "@/features/items/firearm-classification";

// The owner's Durability rules of January 1, 2027: docs/rules/durability-2027-01-01.md.

/** Fractions round up once, at the end. */
const whole = (amount: number) => Math.ceil(Math.round(amount * 1e6) / 1e6);

/** What a weapon loses when it lands: the damage beyond twice its own, or the damage that was soaked, whichever is more. */
export const weaponWear = (total: number, base: number, soaked: number) => whole(Math.max(0, total - base * 2, soaked));
/** What a weapon or shield loses when it blocks or parries: half the damage it stopped. */
export const defenseWear = (stopped: number) => whole(Math.max(0, stopped) / 2);
/** What one shot costs a bow or crossbow (1), or any other gun (2). */
export const shotWear = (weaponType: string) => projectileWeaponFamily(weaponType) ? 1 : 2;

export type Durability = { left: number; of: number; broken: boolean };
/** What a piece has left. Something without a Durability never wears. Nothing counts as broken where the Campaign doesn't use the rule. */
export function durability(maximum: number | null | undefined, lost: number, wears = true): Durability | null {
  if (!maximum || maximum <= 0) return null;
  const left = Math.max(0, maximum - lost);
  return { left, of: maximum, broken: wears && left === 0 };
}
export const BROKEN = "It needs a repair first.";
/** As it stands on a sheet: what is left of how much. */
export const durabilityText = ({ left, of, broken }: Durability) => `${left}/${of}${broken ? " · broken" : ""}`;

/** What each worn piece took out of the damage, and what all protection together took. */
export function absorbed(resolution: IncomingEffectResolution): { worn: Record<string, number>; total: number } {
  const worn: Record<string, number> = { ...resolution.absorbed }, entries = resolution.stages.flatMap(stage => stage.entries);
  let total = 0;
  for (const { operation, sourceId, before, after } of entries) {
    if (!["subtract-worn-soak", "subtract-natural", "subtract-signed-soak-total"].includes(operation) || typeof before !== "number" || typeof after !== "number") continue;
    const took = Math.max(0, before - after); total += took;
    if (operation === "subtract-worn-soak" && sourceId && !resolution.absorbed && took) worn[sourceId] = (worn[sourceId] ?? 0) + took;
  }
  return { worn, total };
}

const WEAPON = /\b(weapon|tool|sword|blade|dagger|knife|machete|axe|club|mace|hammer|spear|staff|flail|whip|bow|crossbow|handgun|pistol|revolver|gun|rifle|shotgun|carbine|baton|truncheon|cudgel)\b/i;
/** Whether a Creature strikes with its own body. What it holds is named in the attack. */
export const strikesWithBody = (attack: string, mode: string | null | undefined) => (mode ?? "melee") === "melee" && !WEAPON.test(attack);

const PARTS: [RegExp, RegExp][] = [
  [/bite|beak|nip|peck|horn|headbutt|head|tusk|gore|tongue|antler|jaw|nibble|fang/i, /head|skull|snout|beak|jaw/i],
  [/kick|hoof|heel|foot|leg|stomp/i, /leg|foot|hoof/i],
  [/tail/i, /tail/i], [/wing/i, /wing/i],
  [/claw|paw|punch|fist|knuckle|arm|talon|pincer|unarmed|slap/i, /arm|hand|claw|paw|fore|front|leg/i],
];
/** The part of its body that a natural attack strikes with, by its name. Without a match it is the trunk, or the first part there is. */
export function strikingPart<T extends { name: string }>(attack: string, parts: readonly T[]): T | undefined {
  const [, where] = PARTS.find(([how]) => how.test(attack)) ?? [];
  return (where && parts.find(({ name }) => where.test(name))) ?? parts.find(({ name }) => /torso|chest|body|trunk|abdomen/i.test(name)) ?? parts[0];
}
