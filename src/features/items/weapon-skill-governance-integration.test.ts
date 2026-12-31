import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function source(path: string): string {
  return readFileSync(path, "utf8");
}

const schema = source("src/db/item-schema.ts");
const domain = source("src/features/items/weapon-skill-governance.ts");
const sharedHierarchy = source("src/features/skills/recursive-skill-library.ts");
const service = source("src/features/items/weapon-skill-governance-service.ts");
const actions = source("src/app/heavens/items/actions.ts");
const editor = source("src/app/heavens/items/item-workspace.tsx");

test("canonical governance persistence uses exact endpoint and weapon-mode ownership", () => {
  assert.match(schema, /export const weaponSkillPathMapping = pgTable/);
  assert.match(schema, /endpointSkillId: integer\("endpoint_skill_id"\).*skill\.id.*onDelete: "restrict"/);
  assert.match(schema, /weapon_skill_path_mappings_mode_profile_fk/);
  assert.match(schema, /foreignColumns: \[weaponFiringMode\.id, weaponFiringMode\.weaponProfileId\]/);
  assert.match(schema, /weapon_skill_path_mappings_default_endpoint_uq/);
  assert.match(schema, /weapon_skill_path_mappings_mode_endpoint_uq/);
  assert.match(schema, /weapon_skill_path_mappings_default_order_uq/);
  assert.match(schema, /weapon_skill_path_mappings_mode_order_uq/);
  assert.match(schema, /review-required.*approved/);
  assert.match(schema, /updatedByUserId/);
});

test("path validation follows exact relationships without tier, name, or Character logic", () => {
  const pathDomain = `${domain}\n${sharedHierarchy}`;
  assert.match(pathDomain, /validateCanonicalSkillPath/);
  assert.match(pathDomain, /ambiguous-parent/);
  assert.match(pathDomain, /broken-parent/);
  assert.match(pathDomain, /normalizedRootName === "spellcraft"/);
  assert.match(pathDomain, /normalizedRootName === "talismanism"/);
  assert.match(pathDomain, /normalizedRootName === "faith"/);
  assert.doesNotMatch(pathDomain, /tier\s*[<>]=?|tier\s*[+-]/i);
  assert.doesNotMatch(service, /campaignCharacter|SkillAllocation|calculatedPercentage|resolvePercentileCheck/);
});

test("Heavens authoring reauthorizes and offers review, path, order, notes, and mode inheritance controls", () => {
  assert.match(actions, /export async function saveCanonicalWeaponSkillGovernance/);
  assert.match(actions, /const \{ session, roles \} = await requireGodOrAdminAccessContext\(\)/);
  assert.match(actions, /assertCanEditSharedLibraryRoot/);
  assert.match(editor, /Governing Skill Paths/);
  assert.match(editor, /Search canonical Skills/);
  assert.match(editor, /Exact endpoint Skill/);
  assert.match(editor, /Approve Valid Path/);
  assert.match(editor, /Return to Review/);
  assert.match(editor, /Move Up/);
  assert.match(editor, /Move Down/);
  assert.match(editor, /inherits the weapon default/);
  assert.match(editor, /No mapping has been inferred/);
  assert.match(editor, /!ammunitionProfile \? <WeaponGovernanceEditor/);
  assert.match(service, /Ammunition Profiles do not author weapon Governing Skill Paths/);
});

test("governance persistence has no Roll, damage, ammunition, Initiative, or override side effects", () => {
  assert.doesNotMatch(service, /campaignSessionRoll|activeHealth|pendingAction|Reaction|consume.*ammunition|Character override/i);
  assert.doesNotMatch(schema, /character_id|character_skill_allocation|calculated_percentage/);
  assert.match(actions, /Remove a Firing Mode's Governing Skill Paths before removing that mode/);
  assert.match(actions, /Remove this Weapon Profile's Governing Skill Paths before removing the profile/);
});
