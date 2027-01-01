# Three rulings added to the 50, December 31, 2026

The owner settled two points that the [50 rulings](owner-rulings-2026-12-31.md) left open, 32 and 35, and said which Skills count for Dodge. These win over anything older.

## 32. Evolution

In the owner's words:

> Creatures: an Evolution raises the Creature's actual Attribute. 45 with a 10-point increase becomes 55. Races: an Evolution raises only the Attribute's maximum. The actual Attribute doesn't change. Someone with 45 Strength and a new maximum of 55 still has 45, and can now advance up to 55. This applies to player characters and to NPCs that have a Race.

On a Creature whose numbers were changed by hand, also that day:

> That doesn't make any sense. I can't add to my Creature's Attributes unless it is a companion. If it's a companion it is treated as an NPC and falls under player character rules, so it would not raise it. It would just get a new max.

What goes with it, also from the owner: don't count an increase twice, don't change anyone who has already evolved, ask when something evolves from a Race into a Creature or the other way around, and don't change how Evolutions affect Health, movement or magic.

### Where the higher number is stored

On the evolved Race or Creature itself. Checked in three databases on the owner's computer, which were only read:

| | Evolutions | Where the increase is | Already evolved |
|---|---|---|---|
| Creatures | 92 | All 92 evolved Creatures already have the higher numbers of their own | Nobody |
| Races | None yet | The evolved Race has its own maximums | Nobody |

The server's database was not checked. Nobody is changed by this ruling in any case: it applies to Evolutions from now on.

### What the site does

- **A Creature** takes the evolved Creature's own numbers. Nothing is added on top. This was already so. 11 of the 92 also lower an Attribute, because the evolved Creature is written that way.
- **A companion** is a Creature that belongs to someone. It keeps its own Attributes. What the evolved Creature has is the highest each may advance to from then on, and the G.O.D. sees it beside each Attribute. Everything else comes from the evolved Creature: body, Size, movement, attacks, abilities.
- **Any other Creature** that the G.O.D. changed by hand gets the evolved Creature's numbers. The G.O.D. is warned first.
- **A Race** changes only the maximums. They are set on the evolved Race, under **Attribute Caps**. The path between two Races no longer has Attribute changes to fill in.
- The review before an Evolution says it for each Attribute: "Strength: stays 45. Maximum: 45 → 55."
- An Attribute above the new maximum stays as it is and can't advance.
- A path written before this ruling may still list an Attribute change. It is shown, isn't applied, and can be removed.
- **Return to the earlier Race**, or to a companion's earlier Creature, keeps what was earned since. For an Evolution made before this ruling, it still takes back exactly what that Evolution gave.
- Health, movement and magic steps on a path work as before.
- A Race can't evolve into a Creature, nor a Creature into a Race. The site refuses it, so no rule was needed.

Code: `src/features/races/race-evolution-transition.ts`, `src/features/evolutions/evolution-execution-service.ts`. Proof: `tests/platform/evolutions.test.mts`.

### Still open

- **A companion that also grows a Size.** Its Attribute stays, but Size multiplies it as for every Creature: from Small to Medium, 20 Strength counts as 20 instead of 15. 79 of the 92 Creature Evolutions grow a Size. The site leaves this as it is.
- **A companion that hasn't evolved yet.** Nothing says how far its Attributes may advance, so the site shows no limit.

## 35. Carrying too much

In the owner's words:

> Between two steps, use the last full step. At 15% over, movement is 80%. The G.O.D. can change it.

The site already did this. Each full 10% over the limit takes 20% of normal movement:

| Over the limit | Movement |
|---|---|
| Up to just under 10% | 100% |
| 10% to just under 20% | 80% |
| 20% to just under 30% | 60% |
| 30% to just under 40% | 40% |
| 40% to just under 50% | 20% |
| 50% and more | None |

Code: `src/features/characters/carrying.ts`. Proof: `tests/rules/carrying.test.ts` and `tests/platform/rulings.test.mts` 14.

## Dodge

In the owner's words:

> The way it will work is any tier 3 under Evasion would dodge. If they don't have the tier 3 then they roll tier 2 parent. If they don't have tier 2 parent they roll tier 1 grandparent. If they don't have that they roll directly off DEX.

> If someone creates a new Dodge Skill we need to be able to make it work for dodging, and any tier 3 Skill under Evasion needs to be able to assign as use for Dodge.

> Someone may create an entire Skill tree just for dodging. We need to be able to allow them to make that Skill so it can dodge.

What the site does:

- **Evasion and every Skill under it count for Dodge**, official or not. Nobody has to choose anything. A new Skill counts as soon as it is saved with Evasion as its parent.
- **Any other tree can dodge as well.** Whoever may change a Skill turns on **Can be used to Dodge** in The Heavens → Skills. It counts with every Skill under it, so turning it on at the top makes the whole tree dodge. An administrator can also look up any standard Skill under Admin → System → **Dodge** and add or remove it.
- **A Character rolls the Skill furthest down that they have** on such a branch. Without that one, they roll its parent, and so on up. With Skills on several branches, the one that is easiest to roll counts.
- **Without any of them they roll DEX**, also when a tree belongs to another Attribute. So a new tree changes nothing for people who don't have it.
- A Skill beside Evasion, also under Agile Movement, doesn't count.
- Creatures keep their own Dodge.

This replaces what the older [Initiative contract](initiative-runtime-contract.md) §49 says about Dodge: a Skill no longer has to be set up before anyone can Dodge, and someone without one rolls DEX instead of the Attribute of that Skill.

Two details the site settled, until the owner says otherwise: the parent of a chosen Skill counts only for someone who has nothing further down, as Agile Movement does for Evasion. Only standard Skills can dodge, not Spells or Special Abilities.

Code: `src/features/tabletop-operations/dodge-skills.ts` and `defense-intervention.ts` `resolveDodgeGovernance`, `src/platform/system/dodge-skills.ts`. Proof: `tests/platform/dodge.test.mts`, `src/features/tabletop-operations/defense-intervention.test.ts`, and the admin journey.
