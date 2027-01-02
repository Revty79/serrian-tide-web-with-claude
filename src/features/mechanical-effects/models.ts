import type {
  ActiveHealthAnatomy,
  ActiveHealthState,
  ActiveHealthView,
} from "../active-state/models";

export const MECHANICAL_EFFECT_SCHEMA_VERSION = 2 as const;

export const RUNTIME_DURATION_KINDS = [
  "until-removed",
  "combat-steps",
  "combat-rounds",
  "scene",
] as const;
export type RuntimeDuration = {
  kind: (typeof RUNTIME_DURATION_KINDS)[number];
  value?: number | null;
  /** Combat Steps it still lasts once the counted time is over, as a Spell that lingers. */
  linger?: number;
  label?: string;
};

export const TEMPORARY_MODIFIER_CHANNELS = [
  "attribute",
  "skill",
  "movement",
  "initiative",
  "soak",
  "damage",
  "roll",
] as const;
export type TemporaryModifierChannel = (typeof TEMPORARY_MODIFIER_CHANNELS)[number];
export const MODIFIER_ATTRIBUTE_KEYS = ["STR", "DEX", "CON", "INT", "WIS", "CHR"] as const;
export type ModifierAttributeKey = (typeof MODIFIER_ATTRIBUTE_KEYS)[number];
/** What a "roll" modifier changes, in percentage points. The "next:" ones are used up by one roll. The "successes:" ones
 * add whole successes to a roll that succeeds. */
export const MODIFIER_ROLL_TARGETS = {
  all: "Every roll",
  attack: "Attack rolls",
  defense: "Defense rolls",
  dodge: "Dodge rolls",
  "next:all": "The next roll",
  "next:attack": "The next attack roll",
  "next:defense": "The next defense roll",
  "successes:all": "Successes on every roll",
  "successes:attack": "Successes on attack rolls",
  "successes:defense": "Successes on defense rolls",
} as const;
export type ModifierRollTarget = keyof typeof MODIFIER_ROLL_TARGETS;
export const inSuccesses = ({ channel, targetKey }: { channel: string; targetKey: string }) => channel === "roll" && targetKey.startsWith("successes:");
/** What a new modifier on this channel starts with. Skills and movement name their own. */
export function firstModifierTarget(channel: TemporaryModifierChannel): string {
  return channel === "attribute" ? "STR" : channel === "roll" ? "all" : "self";
}

export type HealthHealEffect = {
  kind: "health.heal";
  amount: number;
  /** "area" heals one part and the rest is lost. "moves-on" starts with one part and goes on to the next. */
  scope: "full-body" | "area" | "moves-on";
  /** The name of the part that is healed, or that healing which moves on starts with. Without one, it goes where it is needed most. */
  first?: string;
  timing?: HealthEffectTiming;
};

export type HealthDamageEffect = {
  kind: "health.damage";
  amount: number;
  application: "localized" | "area" | "full-body";
  timing?: HealthEffectTiming;
  /** The type of this effect alone, for example venom in a bite that pierces. Without one, it has the type of its source. */
  damageType?: string;
};

export type HealthEffectTiming = {
  mode: "immediate" | "over-time";
  frequency?: "combat-steps" | "combat-rounds";
  applications?: number;
  firstApplication?: "immediate" | "next-interval";
};

export type ManualEffect = {
  kind: "manual";
  title: string;
  description: string;
};

export type ConditionApplyEffect = {
  kind: "condition.apply";
  name: string;
  description: string;
  duration: RuntimeDuration;
  damageType?: string;
};

export type ModifierApplyEffect = {
  kind: "modifier.apply";
  label: string;
  channel: TemporaryModifierChannel;
  targetKey: string;
  amount: number;
  duration: RuntimeDuration;
  damageType?: string;
};

export type MechanicalEffect =
  | HealthHealEffect
  | HealthDamageEffect
  | ConditionApplyEffect
  | ModifierApplyEffect
  | ManualEffect;

export type MechanicalEffectSource =
  | { kind: "item"; id: number; name: string }
  | { kind: "spell"; id: string; name: string }
  | { kind: "creature-ability"; id: string; name: string }
  | { kind: "derived-ability"; id: number; name: string }
  | { kind: "god"; id: string; name: string }
  | { kind: "system"; id: string; name: string };

export type MechanicalEffectDefinition = {
  schemaVersion: typeof MECHANICAL_EFFECT_SCHEMA_VERSION;
  effect: MechanicalEffect;
  source?: MechanicalEffectSource;
};

export type MechanicalEffectApplication = {
  targetCharacterId?: number | null;
  poolKey?: string | null;
  hitLocationNumber?: number | null;
  /** Whole-body damage where armor stopped a different share in each part. */
  partAmounts?: Record<string, number>;
};

export type MechanicalEffectHealthContext = {
  anatomy: ActiveHealthAnatomy;
  state: ActiveHealthState;
};

export type MechanicalEffectSelectionRequirement =
  | "target-character"
  | "hp-pool"
  | "hit-location-or-hp-pool";

export type MechanicalEffectPlanStatus =
  | "ready"
  | "needs-selection"
  | "manual"
  | "invalid";

export type MechanicalEffectValidationIssue = {
  code:
    | "invalid-effect"
    | "unsupported-kind"
    | "invalid-amount"
    | "unsupported-scope"
    | "unsupported-application"
    | "empty-manual-title"
    | "empty-manual-description"
    | "empty-condition-name"
    | "invalid-condition-description"
    | "empty-modifier-label"
    | "unsupported-modifier-channel"
    | "invalid-modifier-target"
    | "invalid-modifier-amount"
    | "invalid-duration"
    | "invalid-damage-type"
    | "invalid-target-character"
    | "invalid-pool-key"
    | "invalid-hit-location"
    | "target-state-mismatch"
    | "health-resolution-failed";
  path: string;
  message: string;
};

export type MechanicalEffectValidationResult =
  | { valid: true; effect: MechanicalEffect; issues: [] }
  | { valid: false; effect: null; issues: MechanicalEffectValidationIssue[] };

export type MechanicalEffectDamageChange = {
  before: number;
  after: number;
};

export type MechanicalEffectPoolDamageChange = MechanicalEffectDamageChange & {
  poolKey: string;
  poolName: string;
};

export type MechanicalEffectHealthResult = {
  previousState: ActiveHealthState;
  nextState: ActiveHealthState;
  before: ActiveHealthView;
  after: ActiveHealthView;
  totalDamage: MechanicalEffectDamageChange;
  poolDamage: MechanicalEffectPoolDamageChange[];
};

export type MechanicalEffectPlan = {
  /** Present only on new runtime plans that passed the shared incoming resolver. */
  incomingEffect?: import("@/features/incoming-effects/models").IncomingEffectResolution;
  status: MechanicalEffectPlanStatus;
  effect: MechanicalEffect | null;
  source: MechanicalEffectSource | null;
  summary: string;
  requirements: MechanicalEffectSelectionRequirement[];
  missingSelections: MechanicalEffectSelectionRequirement[];
  issues: MechanicalEffectValidationIssue[];
  healthResult: MechanicalEffectHealthResult | null;
};
