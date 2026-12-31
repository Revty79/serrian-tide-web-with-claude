import type { RecordKind } from "@/db/store-schema";

/** The most one product can include. The database checks it too. */
export const CONTENTS_LIMIT = 500;
export const RECORD_KINDS = ["race", "creature", "skill", "derivedAbility", "item"] as const satisfies readonly RecordKind[];
/** The libraries people know, in the order they see them. Items are kept in two of them. */
export const LIBRARIES = {
  race: { one: "Race", many: "Races", href: "/heavens/races" },
  creature: { one: "Creature", many: "Creatures", href: "/heavens/creatures" },
  skill: { one: "Skill", many: "Skills", href: "/heavens/skills" },
  derivedAbility: { one: "Derived Ability", many: "Derived Abilities", href: "/heavens/derived-abilities" },
  equipment: { one: "Equipment", many: "Equipment", href: "/heavens/equipment" },
  inventory: { one: "Inventory Item", many: "Inventory Items", href: "/heavens/inventory" },
} as const;
export type LibraryName = keyof typeof LIBRARIES;
export const LIBRARY_NAMES = Object.keys(LIBRARIES) as LibraryName[];
/** Something to pick in the product editor. `value` is read back by the server, which checks everything again. */
export type Choice = { value: string; name: string; note: string; blocked?: string };
export type ChoiceGroup = { id: string; label: string; choices: Choice[]; empty: string };
