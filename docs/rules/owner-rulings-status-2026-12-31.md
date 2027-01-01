# The 50 rulings: what the site does

The [rulings](owner-rulings-2026-12-31.md) are the owner's decisions. This page says how far the site follows them. Three things are kept apart:

- **Decided:** all 50, by the owner, on December 31, 2026. Three of them, 32, 35 and 36, were [settled further](owner-rulings-added-2026-12-31.md) the same day. What a ruling leaves open is under [Gaps](#gaps-the-rulings-leave-open), and nobody has decided it.
- **Built:** all 50. 13 were already right, the rest needed work.
- **Played:** by tests and by walking the screens in a browser. No real group has played with them yet.

Paths start in `src/features/` unless they say otherwise. `rulings` means `tests/platform/rulings.test.mts`, which plays whole fights on a real database and reads every player's view after every order. `bodies`, `areas`, `carrying`, `abilities`, `rolls-and-damage`, `time-and-movement` and `weapons-and-magic` are files in `tests/rules/`.

## Bodies and healing

| # | Before | Now | Where | Proof |
|---|---|---|---|---|
| 1 | 0 in total took someone out of the fight. Nothing happened at −1 while the head was whole | Unconscious at 0, dead at −1, whatever the parts say | `tabletop-operations/combat-health-outcome.ts` | `bodies`, `fights` |
| 2, 3 | A Neck or a Cephalothorax was like any other part | They follow the Head | `tabletop-operations/body-parts.ts` | `bodies` |
| 4 | Only arms, legs, wings, tentacles and limbs could be lost | Also Tail, Claw, Foot, Fin and Fin Skirt | `body-parts.ts` | `bodies` |
| 5 | A Creature without a head never died by itself | Unconscious at 0 in total, dead at −1 | `combat-health-outcome.ts` | `bodies`, `fights` |
| 6 | A Character lost the amount once from the total. A Creature lost nothing from its parts | Once for every distinct part, and the sum from the total once. A Human hit for 4 loses 24. A body that is all one part loses 4 | `active-state/health-rules.ts`, `active-health-service.ts`, `tabletop-operations/direct-creature-health-service.ts`, `incoming-effects/whole-body.ts` | `bodies`, `fights` |
| 7 | Healing a part raised the total for Creatures only | It raises both by what was really healed. The rest is lost | `health-rules.ts` | `bodies` |
| 8 | Whole-body healing gave the amount once | Every injured part gets it, unless the effect says otherwise | `health-rules.ts` | `bodies` |

Parts are found by their own ID, never by counting hit results, so nothing had to be renumbered and nothing is ambiguous in the owner's library. **Found on the way:** 141 of the 159 Creatures with a head carry a note on it ("Use the existing injury and body-part rules for this pool.") that the game read as an exception, so their head could never be lost. And 13 Creatures reach one Head by two hit results, which the game took for two heads. Both are fixed.

## Waking up and Initiative

| # | Before | Now | Where | Proof |
|---|---|---|---|---|
| 9 | Someone healed woke up by themselves | The G.O.D. sees them under **Waking up**: a recovery roll, or **Wake them up now**. With full automation they wake at once | `tabletop-battle/conditions.ts` | `rulings` 9, 10 |
| 10 | Nothing until the next Round | Half of the normal Initiative at once, once a Round | `conditions.ts`, `tabletop-operations/round-continuity.ts` | `rulings` 9, 10 |
| 11 | Freed in the same Round gave half on top | The balance goes on. 12 with 4 spent leaves 8 | `round-continuity.ts` | `rulings` 11, 12, `time-and-movement` |
| 12 | Right | Half when the Round began while paralyzed. Debt stays | `round-continuity.ts` | `rulings` 11, 12 |

## Fighting and moving

| # | Before | Now | Where | Proof |
|---|---|---|---|---|
| 13 | A hold outlived its holder | An unconscious holder lets go. From a paralyzed one, the captive walks free for 1 Initiative without a roll | `tabletop-battle/grapple.ts`, `conditions.ts` | `rulings` 13 |
| 14, 34, 35 | Weight was shown and never counted. Nobody could be dragged | A captive counts as weight. Each full 10% over takes 20% of normal movement, down to nothing. The G.O.D. can set another share | `characters/carrying.ts`, `tabletop-battle/load.ts` | `carrying`, `rulings` 14 |
| 15 | Right | A holder can attack someone else with a free limb. The site counts the limbs that aren't holding anyone or injured, and refuses a weapon that needs more | `tabletop-operations/source-use.ts`, `combat-injury-timing.ts` | `rulings` 13 and 15, `combat-injury-timing.test.ts` |
| 16 | A tie went to the escaper after double zero | Only if the holder didn't roll it too | `round-continuity.ts` | `rolls-and-damage` |
| 17 | The G.O.D. decided | The holder wins | `round-continuity.ts` | `rolls-and-damage` |
| 18 | Right | With 1 of 3 paid, 2 more. A step that never began is free | `tabletop-battle/path-service.ts` | `time-and-movement` |
| 19 | Only possible after paralysis | **Give up …** costs what was already spent | `tabletop-battle/departure.ts` | `rulings` 19 |
| 20 | Only the attack cost double | Drawing and reloading too | `tabletop-operations/combat-melee-draw-service.ts`, `firearm-readiness-service.ts` | `rulings` 20, `weapons-and-magic` |
| 21 | Everything could be bought in a fight | Fate Points only. Advancement says why the rest waits | `src/app/characters/actions.ts` | `rulings` 21 |

## Casting

| # | Before | Now | Where | Proof |
|---|---|---|---|---|
| 22 | A Spell outside a fight always did its basic amount | It rolls, counts successes, spends mana and has its effect. No Initiative | `characters/character-spell-runtime-service.ts` | `rulings` 22 |
| 23 | Nobody could defend while casting | From Master on, always. Before that, with Combat Casting | `tabletop-operations/combat-casting.ts` | `rulings` 23, 25, 26, 27 |
| 24 | | Any Combat Casting allows the roll. A success allows a normal defense while the Spell goes on | `tabletop-battle/casting.ts` | `rulings` 24 |
| 25 | | After a failure: give up the Spell and defend, or go on without a defense | `casting.ts` | `rulings` 25 |
| 26 | | From Master on, a success adds the whole percentage. 45 and 30 make 75 | `defense-intervention-service.ts` | `rulings` 26 |
| 27 | | A failure from Master on still allows the normal defense | `combat-casting.ts` | `rulings` 27 |
| 28 | Every Special Ability wanted a roll | Only when it is written: a set target, a choice left to the G.O.D., or words about a roll | `tabletop-operations/ability-roll.ts` | `abilities` |

## Poison, limits and the world

| # | Before | Now | Where | Proof |
|---|---|---|---|---|
| 29 | None | One system for Creatures, Items, Spells and Abilities. An effect is a poison when its Damage Type says Poison. The G.O.D. can add a poison by hand and cure it. [What the Rattlesnake's venom does](fight-rules-2027-01-01.md#venom-of-the-rattlesnake) came later | `poison/`, `tabletop-battle/poison.ts` | `poison.test.ts`, `rulings` 29 to 31 |
| 30 | Right | CON 40 gives Poison Resistance as a fixed Derived Ability. Poison Immunity stays a Special Ability of its own | `poison/poison.ts` | `poison.test.ts`, `rulings` |
| 31 | | **Flagged.** The description of Poison Resistance (`DA-CON-40-POISON-RESISTANCE`) is empty in the owner's library. The G.O.D. is told, and no number is made up | `poison/poison.ts` | `poison.test.ts` |
| 32 | A Race Evolution changed the Attribute itself | A Race Evolution raises only the maximum. A Creature takes the evolved Creature's own numbers, but a companion keeps its own and gets new maximums. [In full](owner-rulings-added-2026-12-31.md#32-evolution). Spells may go past a maximum | `races/race-evolution-transition.ts`, `evolutions/evolution-execution-service.ts` | `tests/platform/evolutions.test.mts`, `race-evolution-transition.test.ts` |
| 33 | A trap set off by the G.O.D. reached Players' Characters only. Someone walking in was hit alone | Everyone standing in it, once each: Characters, NPCs and Creatures, in a fight and outside one, whether someone walked in or the G.O.D. set it off | `tabletop-environment/danger.ts`, `hazards.ts` | `exploration`, `rulings` 33 |
| 36, 37 | Any number of suits could be worn | An armor Item says whether it **Can be layered**, and as what. [In full](owner-rulings-added-2026-12-31.md#36-armor-that-can-be-layered). Two pieces on one layer over the same part can't be worn together. Two copies of one piece on a named layer are refused too. Different layers add up: 2 and 6 give 8. Has nothing to do with what a picture shows | `items/armor-layers.ts` | `armor-layers.test.ts`, `rulings` 36 |
| 38 | Corrected earlier | Spending 0.15 of 1 leaves 0.85 | `characters/currency-rules.ts` | `tests/platform/money.test.mts` |
| 39 | Any whole number was accepted | The Campaign says given or rolled, full or half, up or down. The player presses **Roll 1d10** once | `characters/fate-points.ts`, `fate-point-service.ts` | `fate-points.test.ts`, `rulings` 39 |
| 40 | The G.O.D. ticked everyone | The map finds everyone in the area. A part of a Spell can be for everyone, allies or enemies, so one Spell can hurt enemies and help friends | `tabletop-battle/area.ts`, `landing.ts`, `spell-construction/spell-sides.ts` | `areas`, `rulings` 40 |
| 41 | A player's roll was always private | **Who sees it:** everyone, only the G.O.D., or chosen people. The G.O.D. can fix it for the Session and always sees every roll | `tabletop-multiplayer/privacy.ts` | `rulings` 41 |

## Kept as they were

| # | Proof |
|---|---|
| 42 | `weapons-and-magic`: 10 easier at short, unchanged at medium, 10 harder at long |
| 43 | `weapons-and-magic`: 15 mana takes 8 Initiative |
| 44 | `weapons-and-magic`: a better practitioner pays less. The Spell page shows the base cost, and the cast window what this caster pays |
| 45 | `weapons-and-magic`: 5, 10, 25, and 1 for 10 |
| 46 | `weapons-and-magic`: +10, +15 and −5 make +20 |
| 47 | `weapons-and-magic`: five fired, four and two successes, two hits |
| 48 | `rolls-and-damage`: 87 hits entry 7 |
| 49 | `time-and-movement`: restored Dexterity counts at once, in debt too. A leftover second way of counting it was removed |
| 50 | `rolls-and-damage`: armor, resistance, natural Soak, temporary Soak, rounded up once at the end |

## How areas work

The rulings say that everyone in the area is reached. These details were needed to build it. Say so if one is wrong.

- Distance is measured between the middles of two squares. A line and a wall are one square wide.
- A line, a cone and a wall leave the caster out. A radius or a zone includes them when they stand in it.
- An ally is the caster, or someone on the same side. **Neutral** people are reached only by parts that are for everyone.
- Without a map, the G.O.D. says who is inside. With one, they can still change it.
- Walls and hills don't stop an area.
- The Spell rules give no width for a cone and no size for a sphere, cube or zone. The G.O.D. enters it once for each fight.

73 Spells have parts marked for allies or enemies, taken from their text. Admin → System → **Allies and enemies** shows the list and sets it with one button. The owner settled [the ten that weren't clear](owner-rulings-added-2026-12-31.md#who-some-spells-reach). Three of them still have nothing that could be marked.

## Still done by hand

The site names these and leaves them to the G.O.D.

- What a summon, an anchor or an illusion of a Spell does at the table. The G.O.D. sees each part by name and can finish them all at once. [Bonuses and penalties](owner-rulings-added-2026-12-31.md#bonuses-and-penalties-in-a-fight) count by themselves, except what no number on the site stands for, such as morale.
- An Ability's effect, when it is written as text.
- Damage that a Spell repeats each Round, or that comes later.
- The width of a cone and the size of a sphere, cube or zone.
- What a Creature can carry. Its weight limit isn't recorded anywhere.
- Everything under "In the rulings, but not in the live fight yet" in the [rules check](rules-check-2026-12-31.md).

## Gaps the rulings leave open

Nothing was made up for these. The game does what the middle column says until the owner decides.

| About | Now |
|---|---|
| 9: the number to reach for a recovery roll, and how often it may be tried | The G.O.D. gives the number, as often as they like |
| 14: how much a Creature can carry, and what one weighs | The G.O.D. sets the movement share |
| 13, 15: which hand a hold keeps busy, when a body has unusual limbs | The site counts hands. The G.O.D. confirms the rest |
| 20: do unloading, cycling, changing the mode and filling a magazine also cost double with one arm | No. Only drawing, loading and attacking |
| 21: what a reroll costs in Quintessence, and what it does | Settled [January 1, 2027](fight-rules-2027-01-01.md#a-second-roll-for-1-quintessence): 1 Quintessence, and the roller chooses which of the two rolls counts |
| 22: what a Spell rolls against when it isn't one of the caster's Skills | Settled [January 1, 2027](owner-rulings-2027-01-01.md#spells-made-or-changed-at-the-table): its Sphere, Discipline or Resonance, or the Skill at the top of their magic. The G.O.D. gives the number for someone with none of them |
| 24: may a caster also Block or Parry | Yes. An older contract names Dodge only. The ruling says "a normal defense" |
| 29: two poisons at once, and what a poison does after the fight | The G.O.D. decides about a second one. A poison ends with the fight |
| 29: how strong a poison is when nobody wrote it down | The G.O.D. decides |
| 31: what Poison Resistance does. Other Derived Abilities have no description either | The G.O.D. counts it in |
| 32: how far the Attributes of a companion may advance before it evolves, and whether Size still multiplies them when it grows | No limit is shown. Size multiplies as for every Creature. Decided since: it shouldn't. That is built with the rest of Evolution, after launch |
| 35: does being overloaded also lower Initiative | No. Movement only |
| 37: a part that armor covers only partly, in whole-body damage | The G.O.D. decides for that part |
| 40: does the caster's own area hurt the caster | Yes, when they stand in a radius or zone that is for everyone |

## The database

One new update, `drizzle/0004_owner-rulings.sql`. It only adds: how a Campaign rolls Fate Points, the roll a Character made, the layer of an armor Item, and the name of a poison. No record is changed, moved or removed. Nobody rolls in an old Campaign until its G.O.D. chooses in its settings how much of the roll counts.

Nothing was changed in bulk. The buttons under Admin → System (**Spell amounts**, **Bonuses and penalties**, **Allies and enemies**, **Spells that grow**, **Armor layers**) show what they would do and wait for an administrator. No starter record was brought in. The separate review of [mana and levels](rules-check-2026-12-31.md#these-need-a-decision) stays open.

## When more work is brought over

The main site's 11A and 11B are [built here](../HANDOFF-11B.md). The corrections are held by tests, not by memory. Each ruling has a test that fails if it is undone, and `npm run test:unit` and `npm run test:platform` run them all. Files are rebuilt here, never copied over these. [For the main site](for-the-main-site-2026-12-31.md) says what differs.
