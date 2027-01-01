import { rulesById } from "./data/spellRules";
import { areaShape, type AreaShape } from "./area-shape";
import type { AdaptedSpellMechanicalEffect } from "./mechanical-effects-adapter";
import type { ModifierSelection, SpellContainer, SpellSide } from "./models/spell";

export type SpellTargetGroupKind = "target" | "aoe";

export type SpellTargetGroup = Readonly<{
  id: string;
  kind: SpellTargetGroupKind;
  containerPath: readonly string[];
  label: string;
  rangeLabel: string | null;
  rangeRuleId?: string;
  shapeLabel: string | null;
  shape?: AreaShape;
  capacity: number | null;
  selfTargeted: boolean;
  automaticEffectIds: readonly string[];
}>;

type ContainerLocation = Readonly<{
  container: SpellContainer;
  path: readonly string[];
}>;

export type SpellTargetGroupAnalysis = Readonly<{
  groups: readonly SpellTargetGroup[];
  groupByEffectId: ReadonlyMap<string, string>;
}>;

export function assertAoESelectionAuthority(
  authority: "god-owner" | "player",
  selectedParticipantIds: readonly number[],
  label: string,
): void {
  if (authority !== "god-owner" && selectedParticipantIds.length > 0) {
    throw new Error(`Only the Campaign-owning G.O.D. may choose ${label} AoE participants.`);
  }
}

export type SpellReach = Readonly<{
  /** How many people the caster may leave out of its areas (Exclude Target). */
  leaveOut: number;
  /** How many people the caster may add who it wouldn't reach (Include Target). */
  add: number;
  /** The sides its parts are made for. Someone added counts as one of them. */
  sides: readonly SpellSide[];
}>;

/** What Exclude Target and Include Target allow. Choosing more targets is what Multi-Target is for. */
export function spellReach(spell: { containers: readonly SpellContainer[]; modifiers: readonly ModifierSelection[] }): SpellReach {
  const containers = [...locateContainers(spell.containers).values()].map(({ container }) => container);
  const people = (ruleId: string) => [spell.modifiers, ...containers.map(({ modifiers }) => modifiers)].flat()
    .reduce((total, entry) => total + (entry.ruleId === ruleId ? Math.max(0, Math.floor(entry.quantity)) : 0), 0);
  const area = containers.some(({ containerRuleId }) => containerRuleId === "aoe");
  const sides = [...new Set(containers.flatMap(({ effects }) => effects.flatMap(({ affects }) => affects ?? [])))].sort();
  return { leaveOut: area ? people("exclude-target") : 0, add: area || sides.length ? people("include-target") : 0, sides };
}

function locateContainers(containers: readonly SpellContainer[]): Map<string, ContainerLocation> {
  const locations = new Map<string, ContainerLocation>();
  const visit = (container: SpellContainer, ancestors: readonly string[]) => {
    const path = [...ancestors, container.id];
    locations.set(container.id, { container, path });
    container.children.forEach((child) => visit(child, path));
  };
  containers.forEach((container) => visit(container, []));
  return locations;
}

/** A container holds five parts at most. A Target inside an area, without a range or targets of its own, holds more parts
 * of that area: what is for allies or for enemies there is for all of them, not for one. */
const holdsPartsOfItsArea = ({ container: { containerRuleId, rangeRuleId, multiTarget }, path }: ContainerLocation, locations: ReadonlyMap<string, ContainerLocation>) =>
  containerRuleId === "target" && !rangeRuleId && !multiTarget && path.slice(0, -1).some((id) => locations.get(id)?.container.containerRuleId === "aoe");

function targetContainerFor(
  effect: AdaptedSpellMechanicalEffect,
  locations: ReadonlyMap<string, ContainerLocation>,
): ContainerLocation | null {
  for (const containerId of [...effect.containerPath].reverse()) {
    const location = locations.get(containerId);
    if (effect.affects && location && holdsPartsOfItsArea(location, locations)) continue;
    if (location && (location.container.containerRuleId === "target" || location.container.containerRuleId === "aoe")) {
      return location;
    }
  }
  return null;
}

export function analyzeSpellTargetGroups(
  spell: { containers: readonly SpellContainer[] },
  effects: readonly AdaptedSpellMechanicalEffect[],
): SpellTargetGroupAnalysis {
  const locations = locateContainers(spell.containers);
  const effectsByGroup = new Map<string, string[]>();
  const groupLocations = new Map<string, ContainerLocation>();
  const groupByEffectId = new Map<string, string>();

  for (const effect of effects) {
    const location = targetContainerFor(effect, locations);
    if (!location) continue;
    const groupId = location.container.id;
    groupByEffectId.set(effect.spellEffectId, groupId);
    groupLocations.set(groupId, location);
    effectsByGroup.set(groupId, [...(effectsByGroup.get(groupId) ?? []), effect.spellEffectId]);
  }

  const groups = [...effectsByGroup].map(([groupId, automaticEffectIds]) => {
    const location = groupLocations.get(groupId)!;
    const { container, path } = location;
    const kind: SpellTargetGroupKind = container.containerRuleId === "aoe" ? "aoe" : "target";
    const rangeRule = container.rangeRuleId ? rulesById.ranges.get(container.rangeRuleId) : null;
    const shape = kind === "aoe" ? areaShape(container.shape) : undefined;
    const shapeRule = container.shape ? rulesById.shapes.get(container.shape.ruleId) : null;
    const size = areaShape(container.shape)?.feet;
    return {
      id: groupId,
      kind,
      containerPath: path,
      label: `${kind === "aoe" ? "AoE" : "Target"} container`,
      rangeLabel: rangeRule?.name ?? null,
      ...(container.rangeRuleId ? { rangeRuleId: container.rangeRuleId } : {}),
      // The rule is named after its smallest size, such as "Radius (10 ft)".
      shapeLabel: shapeRule && size
        ? `${shapeRule.name.replace(/ \(.*/, "")} ${size} ft`
        : shapeRule ? `${shapeRule.name}${container.shape && container.shape.quantity > 0 ? ` +${container.shape.quantity} ${shapeRule.incrementLabel ?? 'increments'}` : ""}`
        : null,
      ...(shape ? { shape } : {}),
      capacity: kind === "target" ? 1 + Math.max(0, container.multiTarget?.additionalTargets ?? 0) : null,
      selfTargeted: kind === "target" && container.rangeRuleId === "self",
      automaticEffectIds,
    } satisfies SpellTargetGroup;
  });

  return { groups, groupByEffectId };
}
