# For the main site, December 31, 2026

This page is for Cody, to bring `serrian-tide-website` in line with the owner's rulings. It lists the fourteen corrections made here and the eleven combat rules that are not in the live fight yet, each with its place in the code and its proof.

- **The corrections are commit `3960713`** in this repository. Their numbers match [the rules check](rules-check-2026-12-31.md).
- **Compared with your `main` at `d9027706`** (December 31). All fourteen mistakes are still there. None of the eleven missing rules has been added to its live fight since.
- **Correction 12 has grown.** The owner has since answered question 8, about money smaller than a coin. That work is in later commits on `main`, not in `3960713`.
- **81 Spells had the wrong damage, healing or draining.** The owner has since approved correcting them from their text. Your records are the same ones. `data/spells/amounts.json` gives every part before and after, and `src/features/spell-construction/amount-corrections.ts` applies it. Also in later commits.
- **The owner has since answered nearly every open question** in [the 50 rulings](owner-rulings-2026-12-31.md). Where this page says that a rule needs an answer, look there first. [Built here since](#built-here-since-the-50-rulings) says what changed.

Paths start at `src/features/` unless they start with `src/`, `tests/` or `docs/`. A path is the same in both repositories unless the text says otherwise. Rulings are files in `docs/rules/` here.

## Applying the corrections

Before the fix, every file it changes in `src/` was the same as yours, except for a few lines in `tabletop-battle/commands.ts`, `tabletop-environment/hazards.ts` and one stylesheet. The change to `src/` applies cleanly to `d9027706`:

```
git show 3960713 --format= -- src > corrections.patch
git apply --exclude='src/features/convergence/workspace/workspace.css' corrections.patch
```

This was tried on a separate copy of your `main`:

| Test file | Before | After |
|---|---|---|
| `tests/rules/time-and-movement.test.ts` | 2 fail (corrections 4 and 5) | All pass |
| `tests/rules/weapons-and-magic.test.ts` | 1 fails (correction 8) | All pass |
| `tests/rules/rolls-and-damage.test.ts` | Can't load: needs a new file | All pass |
| `tests/rules/characters-and-world.test.ts` | Can't load: needs a new file | All pass |

Four tests in these files are marked `todo` in `3960713`. They are questions for the owner, not failures. Typecheck found no error in a changed file. It could not check everything, because that copy had no `ops/` folder and some of your packages were missing.

To run the tests you also need `tests/css-modules.mjs`, and `data/canon/source/serrian-tide-creature-seed.json` for the last file:

```
node --import ./tests/css-modules.mjs --import tsx --test tests/rules/time-and-movement.test.ts
```

`tests/platform/fights.test.mts` plays whole fights on a throwaway database. It uses `tools/test-database.mjs` from this repository, so its setup needs adapting to yours. It was read for this page, not run again.

## The fourteen corrections

| # | What was wrong | Where in the main site | Proof |
|---|---|---|---|
| 1 | Bleeding, poison, fire, gas and traps never knocked anyone out | `tabletop-environment/danger.ts`, `tabletop-operations/duration-lifecycle-service.ts` | Fight test for traps and gas. None for poison or bleeding |
| 2 | Whole-body damage looked at total Health only | `tabletop-operations/combat-damage-outcome-service.ts` | Fight test and unit tests |
| 3 | A new fight ignored earlier injuries | `tabletop-battle/admission.ts` | Fight test |
| 4 | Simultaneous choices depended on who clicked first | `tabletop-operations/initiative-runtime.ts`, `tabletop-battle/flow.ts` | Fight test and unit test |
| 5 | A stopped move paid for a square never entered | `tabletop-battle/travel.ts` | Unit test |
| 6 | An unfinished attack hit someone who had left | `tabletop-battle/state.ts`, `resolve.ts` | Fight test |
| 7 | Nobody could leave during sealed choices or while paralyzed | `tabletop-battle/commands.ts`, `state.ts` | Fight test |
| 8 | Sustained fire could outlast its ammunition | `tabletop-operations/firearm-attack.ts` | Unit tests |
| 9 | Saved Creatures rolled every Attribute as 25 | `forms/effective-form-service.ts` | Fight test for one Check |
| 10 | Spells made on the site could not be learned | `src/app/characters/actions.ts` | Unit test |
| 11 | Race Skills counted only after saving the sheet | `items/character-weapon-governance-service.ts` | Fight test |
| 12 | A purse that doesn't divide into coins blocked saving | `src/app/characters/actions.ts` | Unit test |
| 13 | An archived Character could spend Quintessence | `src/app/characters/actions.ts` | Test of the code only |
| 14 | A trap set by an earlier G.O.D. made moves fail | `tabletop-environment/danger.ts`, `weather.ts` | Fight test for gas, added after `3960713` |

"Fight test" means a test in `tests/platform/fights.test.mts`.

### 1. Damage that isn't an attack

Only attacks checked whether someone fell. Everything else took Health and stopped there.

- **Ruling:** `combat-head-health-clarification-2026-09-09.md` (0 is unconscious, −1 is dead) and `combat-limb-and-body-health-clarification-2026-09-09.md` (a limb is disabled at 0, and this happens automatically).
- **Here:** the rules are in the new `tabletop-operations/combat-health-outcome.ts`, `combatHealthOutcome`. `reviewCombatHealthInTransaction` in `combat-damage-outcome-service.ts` compares everyone's Health with their condition. `reviewHealth` in `tabletop-battle/conditions.ts` runs it from `runBattle` (after the orders listed in `hurts`) and from `manageHazards` when the G.O.D. sets off a trap. `combat-limb-state.ts` and `combat-condition-alerts.ts` now accept a limb that no single attack disabled.
- **Main site:** `danger.ts` `fire`, and `duration-lifecycle-service.ts` `bindPeriodicHealthEffectInTransaction` and `advancePeriodicHealthEffectsInTransaction`, take Health and check nothing. Only `action-effect-plan-service.ts` calls `recordCombatDamageOutcomeInTransaction`.
- **Proof:** fight tests "a trap in the middle of a fight knocks someone out, and a worse one kills" and "damage to the whole body counts in every part, whatever caused it" (gas). Unit test "everyone's Health is read the same way, whatever hurt them" in `tests/rules/rolls-and-damage.test.ts`. No whole fight tests bleeding, poison, or a limb lost to a trap.

### 2. Damage to the whole body

An explosion could take a head far below 0 without any effect, because only the total was compared.

- **Ruling:** the same two files. On December 31 the owner added that a Character whose body is all one part follows the Creature rule: incapacitated at 0, dead at −1.
- **Here:** `combatHealthOutcome` checks every part when no part was named. `recordCombatDamageOutcomeInTransaction` uses it.
- **Main site:** `recordCombatDamageOutcomeInTransaction` compares only the total when there is no `poolKey`, and its one-part rule covers Creatures only.
- **Proof:** fight tests "damage to the whole body counts in every part, whatever caused it" and "a Creature that is all one part drops at 0 and dies at -1". Unit test "a body that is all one part is incapacitated at 0 and dead at -1, Creature or Character" in `rolls-and-damage.test.ts`.

### 3. Injuries people arrive with

Someone who died in the last fight could act in the next one.

- **Ruling:** the same two files. They count the Health someone has now, after all damage so far.
- **Here:** `runBattle` calls `reviewHealth` after `start`, `join` and `return`. `boundary` in `state.ts` keeps a late arrival who can't act suspended.
- **Main site:** `admission.ts` `enroll`, `initiate` and `reinforce` never read Health. `syncConditions` in `conditions.ts` reads only what that same fight recorded.
- **Proof:** fight test "someone who arrives with a ruined head cannot act". Arriving with a disabled limb is not tested.

### 4. Choosing at the same moment

When someone's balance was above the clock, as after a late arrival, one order of choosing worked and the other was refused.

- **Ruling:** `combat-rulings.md`, "Acting and responding" (simultaneous choices stay sealed until all are in), `combat-completion-contract.md`, "Separate boundaries", point 2, and `initiative-runtime-contract.md` §6 and §37.
- **Here:** `initiative-runtime.ts` `startInitiativeAction` and `holdInitiative` take `alongside`, the actions begun from the same sealed group. The new `opportunityAt` leaves those out. The list is passed from `flow.ts` (`seal`, `begin`), `declare.ts` (`choose`, `startGroup`, `reveal`) and `action-declaration-service.ts` (`commitActionDeclarationInternal`).
- **Main site:** the same functions without `alongside`. `begin`, `startGroup` and `reveal` don't exist there. Their work is inside `seal` and `choose`.
- **Proof:** fight test "someone who arrives late with more Initiative and someone already there may choose in either order". Unit test "choices at the same Initiative work in either order when one person's balance is above the clock" in `tests/rules/time-and-movement.test.ts`, which fails on your `main`.

### 5. A move stopped between two squares

Stopping exactly at the end of a step also charged for the next one.

- **Ruling:** `tabletop-directions-2026-12-29.md` §2, "Interrupted movement". You have the same text in `docs/architecture/tabletop-rebuild/continuation-05-06.md`. The short version is `tabletop-continuation.md`, "026 and 037 · movement and restraint".
- **Here and main site:** `tabletop-battle/travel.ts` `interrupt`.
- **Proof:** "a move stopped exactly between two steps doesn't pay for the step that never began" in `time-and-movement.test.ts`, which fails on your `main`. "a move interrupted partway through a step pays for all of that step and none of the later ones" protects the other half of the ruling.

### 6. An attack on someone who has left

- **Ruling:** `combat-arrivals-departures-2026-09-08.md`, fifth point: unfinished incoming attacks whose target leaves need a G.O.D. ruling.
- **Here:** `state.ts` `adjust` marks the attack with `away`, using the new `aimedAt`. `resolve.ts` lists it (`openRulings`, `decisions`) and refuses to finish until the new order `ruleAway` (`model.ts`) answers. If it doesn't land, `withholdActionEffectsInTransaction` in `action-effect-plan-service.ts` holds back the effect. The question is shown by `Outcomes` in `action-picker.tsx`, and `automation.ts` `proposal` waits for it.
- **Main site:** "leave" in `state.ts` `adjust` records nothing about attacks already on their way, and `resolve.ts` `resolve` applies them.
- **Chosen here, not in a ruling:** someone who left still counts for what the action costs. The attacker gets nothing back.
- **Proof:** fight test "someone who left cannot be hit until the G.O.D. says so", with both answers. An aimed shot at someone who leaves is not tested.

### 7. Leaving at any moment

- **Ruling:** the same file, second and seventh points: the G.O.D. may withdraw anyone, and the other choices stay sealed.
- **Here:** the new `tabletop-battle/departure.ts` `depart`, called early in `commands.ts` `act`. It also needed changes in `state.ts` `adjust`, `declare.ts` `reveal`, `combat-participation-service.ts` `suspendCombatantInTransaction` and the new `openCheckpointResponsesInTransaction` in `declaration-checkpoint-service.ts`.
- **Main site:** `act` refuses everything except a choice while choices are sealed, and refuses to continue while a defense is open. `adjust` refuses to withdraw anyone who isn't `ready`.
- **Chosen here, not in a ruling:** leaving is refused only while a tie or a ruling is waiting, or when shots already fired still have to be worked out. A sealed choice aimed at the person who left is opened again, at no cost.
- **Check this one:** the ruling says a departing member's own choice "is retained". Here it stays in the log and is not played.
- **Proof:** fight test "someone may leave while others are still choosing, or while they cannot act". It tests paralysis. Leaving while unconscious is not tested.

### 8. Sustained fire and ammunition

With 5 rounds and 3 for each Initiative, someone could choose to fire for 3. The third moment had nothing to fire, and the clock stopped for everyone.

- **Ruling:** `combat-sustained-fire-clarification-2026-09-08.md`: ammunition is spent at each Initiative of firing.
- **Here and main site:** `tabletop-operations/firearm-attack.ts` `planFirearmDelivery`. It now refuses a duration longer than the ammunition and gives the reason.
- **Proof:** "sustained fire cannot be planned past the last loaded round" in `tests/rules/weapons-and-magic.test.ts`, which fails on your `main`. Also "delivery uses only authored cadence and blocks insufficient ammunition" in `tabletop-operations/firearm-attack.test.ts`. It gained this case and its aiming label changed, so take the new version.

### 9. Attributes of saved Creatures

Saving a Creature as an NPC writes 25 for all six Attributes, and the rolls used those.

- **Ruling:** none names this. The site already has the rule: `creatures/creature-size-rules.ts` `resolveEffectiveCreatureStatistics` multiplies a Creature's own Attributes by its Size.
- **Here:** the new `readCreatureAttributesInTransaction` in `forms/effective-form-service.ts`, used by `effectiveAttributeInTransaction` and by everything that read the saved rows:
  - `items/character-weapon-governance-service.ts` `loadCharacterSkillLineageInputInTransaction`
  - `items/equipment-state-service.ts` `readCharacterEquipmentStateInTransaction`
  - `tabletop-operations/roll-runtime-service.ts` `resolveGoverningSourceSnapshot`
  - `tabletop-operations/firearm-attack-service.ts` `loadFoundation`
  - `tabletop-operations/weapon-damage-modifiers-service.ts` `readWeaponDamageModifiers`
- **Main site:** `creatures/creature-npc-constructor-service.ts` `createCreatureNpcInTransaction` writes the 25s, and the functions above read them. Saved rows don't need repair. They are no longer used for the number.
- **Proof:** fight test "a saved Creature rolls with its own Attributes". It tests a Strength Check, not weapon damage or carrying.

### 10. Learning Spells made on the site

This also covers psionic Skills and reverberations. Their level was read only from the imported spreadsheet, so a new one had no level and could never be learned.

- **Ruling:** none names this.
- **Here:** the new `characters/spell-level.ts` `spellRecords` takes the recorded level if there is one, and otherwise works it out from how the Spell was built. `src/app/characters/actions.ts` uses it in `getCharacter` and `advanceCharacterSkills`.
- **Main site:** `readSpellImportReference` in `actions.ts` reads only the `spell-import-source` record. `canAccessSupernaturalSkillAtLevel` in `characters/character-rules.ts` then refuses.
- **Proof:** "a Spell written on the site is learned at the level its construction gives, an official one at its recorded level" in `tests/rules/characters-and-world.test.ts`. It tests the rule, not the action that saves it.

### 11. Skills given by a Race

After an Evolution to a new Race, its Skills counted only once someone had opened and saved the sheet.

- **Ruling:** none names this.
- **Here:** the new `characters/race-skill-service.ts` `withRaceSkillsInTransaction`, used by `loadCharacterSkillLineageInputInTransaction` and by `active-state/active-mana-service.ts` `loadDerivedManaProfiles`. It needs the new `readCampaignSkillAccess` in `campaigns/campaign-skill-access-service.ts`. `roll-mechanical-snapshot.ts` (`skillOrigin`, `skillOriginLabel`) records that the points came from the Race.
- **Main site:** those two loaders read only saved Skills. `reconcileRacialSkillAnchors` runs only in `src/app/characters/character-editor.tsx` and `characters/random-character.ts`.
- **Proof:** fight test "a Skill a Race gives counts at once, before the sheet is saved again". Mana is not tested.

### 12. Money that doesn't divide into coins

With 122 credits and coins of 100 and 10, the G.O.D. could not save the sheet.

- **Ruling:** the owner's answer to question 8, in the rules check under "Answered on December 31". Keep the exact amount and show clearly what is left over.
- **In `3960713`:** `characters/currency-rules.ts` `getPurseAfterCoinEdit`, used by `saveCharacter` in `src/app/characters/actions.ts`.
- **Main site:** `saveCharacter` works the balance out again from the coins (`getCanonicalCreditsFromHoldings`), and its own check then refuses the difference.
- **Proof:** "a G.O.D. can save a sheet whose purse the coins can't fully show, without losing the rest" in `characters/currency-rules.test.ts`. It tests the function, not the saving.

**What later commits on `main` add.** Take this together with the correction:

- `getCampaignMoneyBreakdown` and `getStoredCampaignMoneyBreakdown` return whole coins, plus `leftover` and `balanced`. The old `fullyRepresented` is gone. You still use it in `currency-rules.ts`, `character-editor.tsx`, `paper-character.ts` and `shop-commerce-service.ts`, and in two tests.
- `formatCampaignMoney` writes prices (`0.15 Mark`). `formatCampaignPurse` writes balances (`99 Mark · 0.85 Mark left over`).
- `tabletop-operations/shop-commerce-service.ts` no longer refuses a purchase that leaves part of a coin.
- Tests: `currency-rules.test.ts`, "the coins and what is left over are always worth the whole balance" in `characters-and-world.test.ts`, and `tests/platform/money.test.mts` (whole purchases on a database).

### 13. Quintessence of an archived Character

- **Ruling:** none. The site already says "Archived Characters are read-only", and `advanceCharacterSkills` already refuses them.
- **Here and main site:** `src/app/characters/actions.ts` `spendCharacterQuintessence`. It now looks only for Characters that aren't archived.
- **Proof:** "an archived Character can't spend Experience or Quintessence" in `characters/character-advancement-rules.test.ts`, added after `3960713`. It reads the code and doesn't play it on a database.

### 14. Traps set by an earlier G.O.D.

A trap works only for the G.O.D. who placed it. Stepping on someone else's gave an error, and the move failed.

- **Ruling:** none.
- **Here:** `danger.ts` `enterHazards` and `weather.ts` `roundWeather` skip a trap whose `by` is not the Campaign's owner.
- **Main site:** `fire` in `danger.ts` refuses. It is reached from `enterHazards` (used by `tabletop-battle/path-service.ts` `settlePaths` and `tabletop-map/binding.ts` `bind` and `changeBoard`) and from `roundWeather`.
- **Not finished here:** nothing lets the new G.O.D. take a trap over. They have to remove it and place it again. A Player's search near such a hidden trap also still fails, in `handling.ts` `handle`, which `detectHazards` calls. No action that changes a Campaign's owner was found in either site, so today this only happens if the owner was changed some other way.
- **Proof:** fight test "what an earlier G.O.D. left behind does nothing, and doesn't stop the fight", for gas that comes back every Round. Stepping on such a trap is not tested.

### Also in the commit

Some wording: the aiming label (`firearm-attack.ts` `getAimTargetModifier`), the Static Assignment note (`spell-construction/data/spellRules.ts`), two help texts (`guidance/field-help.ts`) and a clearer reason for a failed Roll (`action-effect-bridge.ts`).

## Built here since: the 50 rulings

[The status page](owner-rulings-status-2026-12-31.md) names the file and the test for each ruling. M4 (dragging, ruling 14) and M9 (Spell range on the map, with ruling 40) below are built too.

These faults came up along the way. They are in the main site as well:

| What goes wrong | Where | Here |
|---|---|---|
| 141 of the 159 Creatures with a head can never lose it. Their hit location carries an ordinary note ("Use the existing injury and body-part rules for this pool."), and any note switches the rules off | `tabletop-operations/combat-limb-state.ts` and the head rules | `body-parts.ts` `needsOwnRuling` knows the ordinary notes |
| 13 Creatures reach one Head by two hit results and count as having two heads | The same | Parts are counted by their own ID |
| A Spell or attack that hurts the whole body again and again can't be applied. It is saved with the part the attack hit, which a whole-body effect may not have | `tabletop-operations/action-effect-plan-service.ts` | `repeatsWhere` in the same file |
| After **Approve and apply**, a part that the G.O.D. must do by hand can no longer be recorded, and the fight stays blocked | `tabletop-battle/action-picker.tsx`, `resolve.ts` | Each part has its name, can be recorded later, and one choice finishes them all |
| Nobody can Dodge until `defense_skill_path_mapping` says which Skills count, and no page fills it | `tabletop-operations/defense-intervention-service.ts` | Evasion and every Skill under it count by themselves. Others are turned on at the Skill or under Admin → System → **Dodge** ([ruling](owner-rulings-added-2026-12-31.md#dodge)) |
| A second way of counting restored Dexterity is left over from an older rule | "penalty-recovery" in `tabletop-operations/initiative-runtime.ts` | Removed (ruling 49) |

## Eleven rules not in the live fight

The live fight is `tabletop-battle/`. The rules check lists these without numbers. They are numbered here in the same order. For most of them the lower layer already exists in both repositories. Your closed `combat-screen/` has older screens for M1, M3, M5, M6 and M7.

| # | Rule | Already in both repositories | Needs an answer first |
|---|---|---|---|
| M1 | Called shots | The request, the ruling and the damage | Answered, and built here ([fight rules](fight-rules-2027-01-01.md)) |
| M2 | Moving during a Dodge, walking and flying | The Initiative change | Answered, and built here ([fight rules](fight-rules-2027-01-01.md)) |
| M3 | Acting after a Hold | The timing, with tests | No. Built here ([fight rules](fight-rules-2027-01-01.md)) |
| M4 | Dragging someone held | Nothing | Answered: ruling 14 |
| M5 | Raising the dead by Spell | The recovery services | Answered, and built here ([fight rules](fight-rules-2027-01-01.md)) |
| M6 | An NPC giving up | The operation and the award | No. Built here ([fight rules](fight-rules-2027-01-01.md)) |
| M7 | A message when someone falls | The alerts | No. Built here ([fight rules](fight-rules-2027-01-01.md)) |
| M8 | An unfinished fight in another Scene | Part of the message | Answered, and built here ([fight rules](fight-rules-2027-01-01.md)) |
| M9 | Spell range on the map | The distance and the range check | How far Touch and Melee Reach go |
| M10 | Uses of Creature abilities, Special Abilities | The stored limits | Answered: ruling 28. The uses are [built here](fight-rules-2027-01-01.md) |
| M11 | Delayed release, backlash, components, surroundings | The options and their cost | Answered, and built here ([fight rules](fight-rules-2027-01-01.md)) |

### M1. Called shots

- **Ruling:** `combat-rulings.md`, "Firearms and magazines". A single-shot called shot adds the Dexterity modifier and additional successes, once.
- **Now:** there is no way to choose one.
- **Where:** a field in `tabletop-battle/model.ts` `selection`, passed on by `source.ts` `candidate` to `calledShot` in `tabletop-operations/authored-choice.ts`. `player-combat-ruling-service.ts` already has the `called-shot` request, where the G.O.D. gives the penalty. `firearm-attack-service.ts` already works out the damage.
- **Answered since, and built here:** [called shots](fight-rules-2027-01-01.md#called-shots).

### M2. Moving during a Dodge, and changing how someone moves

- **Ruling:** `initiative-runtime-contract.md` §27: a Dodge costs 1 and may move up to Base Movement. §24: changing between walking and flying changes Current Initiative by the difference between the two totals.
- **Now:** a Dodge has no path. The way someone moves is chosen only when they enter the fight (`admission.ts` `enroll`).
- **Where:** for the Dodge, a path on `respond` in `model.ts`, then `response.ts` `answer` and the checks in `path-service.ts`. For walking and flying, a new order that uses `resolveInitiativeCapacityInTransaction` and `changeNormalTotalInitiative` (`initiative-runtime.ts`), which already takes a movement mode.
- **Answered since, and built here:** [moving while dodging](fight-rules-2027-01-01.md#moving-while-dodging), and [walking and flying](fight-rules-2027-01-01.md#walking-and-flying).

### M3. Your own action after a Hold

- **Ruling:** `initiative-runtime-contract.md` §15. Someone who Holds may step in later, for example to time a spell or an attack.
- **Now:** `flow.ts` `choices` offers a holder only Pass. They can answer an action through `contact.ts` and `response.ts`, not start one.
- **Where:** `flow.ts` (`choices`, `verify`, `begin`), `declare.ts` `choose`, and `source.ts` `list`, which expects an ordinary turn. `startInitiativeAction` already accepts `heldIntervention`, and so does `authored-choice.ts`.
- **Built here since:** [acting after a Hold](fight-rules-2027-01-01.md#acting-after-a-hold).
- **Groundwork tests:** "Held 23 to 21 intervention spends retained Initiative and completes before a new action at 21" and "a Held completion above a lower normal opportunity resolves without rewinding world time" in `tabletop-operations/initiative-runtime.test.ts`.

### M4. Dragging someone who is held

- **Ruling:** there isn't one. `tabletop-continuation.md`, "026 and 037", says it "does not define dragging". Your `docs/architecture/tabletop-rebuild/rulings.md` lists it as needing a rule too.
- **Now:** someone held can't move, and the holder moves without them.
- **Where:** `grapple.ts`, `path-service.ts` (`planRoutes`, `settlePaths`) and `flow.ts`.
- **Answered since:** ruling 14. The person held counts as weight, and rulings 34 and 35 say how weight slows someone down. Built here in `tabletop-battle/load.ts`.

### M5. Raising the dead by Spell

- **Ruling:** `combat-head-health-clarification-2026-09-09.md`: only a revival tied to its source undoes death, never ordinary healing. `combat-freeze-and-ui-handoff-2026-09-08.md` names the two operations in its table.
- **Now:** `conditions.ts` `ruleCondition` refuses to undo death, and no other order can.
- **Where:** a new order in `model.ts` and `resolve.ts` that calls `resolveCombatSpellRecoveryInTransaction` and `resolveCombatRevivalExpirationInTransaction` in `combat-spell-recovery-service.ts`. The Spells it knows are in `combat-recovery-spells.ts`. After that, `syncConditions` has to run.
- **Answered since, and built here:** [raising the dead](fight-rules-2027-01-01.md#raising-the-dead). Nobody rolls when Cycle of Rebirth ends. The two operations became one, `reviveInTransaction`.

### M6. An NPC giving up

- **Ruling:** `combat-rulings.md`, "Rewards": NPCs may yield, and the G.O.D. chooses the award. `creature-defeat-rewards-2026-09-21.md` keeps this for NPCs and doesn't extend it to Creatures.
- **Now:** they can only leave, which gives no award. `rewards.ts` `endReview` lists an NPC only if `npcRewardEvidence` (`combat-xp.ts`) finds death, incapacity or a recorded surrender, and nothing in the live fight records one.
- **Where:** a "gives up" choice on `leave` in `model.ts`, then `departure.ts` `depart` (new here with correction 7). `combat-participation-service.ts` already has the operation `surrender`.

### M7. A message when someone falls

- **Ruling:** `combat-limb-and-body-health-clarification-2026-09-09.md`. The G.O.D. sees everyone's alerts and a Player sees their own. A message stays until it is acknowledged.
- **Now:** there is no message. After a trap, poison or gas, the combat log has its own line. After an attack, the fall is only in that attack's full record and in the person's state.
- **Where:** `read.ts` (`viewBattle`, `project`) and `panel.tsx`. `combat-condition-alerts.ts` `combatConditionAlerts` already builds the list for the right reader, but only `combat-projection-service.ts` uses it, and the live fight doesn't use that.

### M8. An unfinished fight in another Scene

- **Ruling:** `tabletop-directions-2026-12-29.md` §3 and `tabletop-continuation.md`, "Scene time and competing completions". The G.O.D. finishes one fight, then resumes the other group, and may change the order when needed.
- **Now:** a Session has one fight at a time. Until it is finished, exploration waits (`tabletop-map/binding.ts` `combatLocked`) and no other fight can start (`admission.ts` `initiate`). In another Scene the G.O.D. reads "Combat is elsewhere" and has to find the Scene. "Return to combat" appears only in the fight's own Scene.
- **Where:** `read.ts` `viewBattle` can name the Scene for the G.O.D. only, and `panel.tsx` can open it. Players must not learn about another Scene.
- **Answered since, and built here:** [setting a fight aside](fight-rules-2027-01-01.md#setting-a-fight-aside).

### M9. Spell range on the map

- **Ruling:** `initiative-runtime-contract.md` §37 and §38: physical distance matters. The ranges are on the Spells themselves (`spell-construction/data/spellRules.ts`: Short 30 feet, Medium 60, Long 120).
- **Now:** targets must be visible. The distance is measured in `source.ts` `candidate` and not used for Spells. Every range except Self and Unlimited is marked for the G.O.D. to confirm.
- **Where:** pass each target's distance as `selections.ranges` from `source.ts` and `magic.ts` `selectSpell`. `resolveSpellCombatRange` in `spell-construction/combat-range.ts` then checks it.
- **Watch out:** that function accepts a distance only when the G.O.D. acts. A distance the server measured needs its own trusted way in, never one from the browser.
- **Missing:** Touch has no number, and Melee Reach says "roughly". Nothing says where to measure from on a large Creature.

### M10. Uses of Creature abilities, and Special Abilities

- **Ruling:** `combat-completion-contract.md`, "Rules to services", row "Item / ability" (supported costs, charges and consumption). `initiative-runtime-contract.md` §31 covers Combat Casting.
- **Now:** a Creature's `useLimits` are stored (`creatures/creature-authoring.ts`) and ignored by `resolveCreatureSource` in `action-source-resolver-service.ts`. Limits on Derived Abilities are enforced. For a Special Ability only the number is used.
- **Where:** `resolveCreatureSource` for the check, and the place where Mana is paid for the count. `combat-derived-ability-service.ts` is the example to follow. Special Ability effects are described in `special-abilities/v2-models.ts`, which nothing in the live fight reads.
- **Answered since:** Combat Casting (rulings 23 to 27) and Rolls for Special Abilities (28). What Rattlesnake Venom does was [settled on January 1](fight-rules-2027-01-01.md#venom-of-the-rattlesnake).

### M11. Delayed release, backlash, components and surroundings

- **Ruling:** `tabletop-directions-2026-12-29.md` §1, "Independent effects": a released spell with a delayed discharge continues even if its caster is paralyzed. `combat-rulings.md`, "Still open", says to ask before building components. `initiative-runtime-contract.md` §47 rejects automatic backfire.
- **Now:** `release-delayed`, `backlash-risk`, `component-requirement` and `environmental-dependency` in `spellRules.ts` change the cost and nothing else.
- **Where:** `tabletop-battle/magic.ts` and `resolve.ts`, and `duration-lifecycle-service.ts` for the wait.
- **Missing:** how the delay is chosen, what a backlash does, and which components count. Backlash has to stay a G.O.D. decision.
- **Answered since, and built here:** [components](fight-rules-2027-01-01.md#components-of-a-spell), [delayed release](fight-rules-2027-01-01.md#a-spell-that-waits-release-delayed), [Backlash](fight-rules-2027-01-01.md#backlash) and [surroundings](fight-rules-2027-01-01.md#surroundings-that-affect-a-spell). A failed damage Spell now hits its caster by itself. This wins over §47.
