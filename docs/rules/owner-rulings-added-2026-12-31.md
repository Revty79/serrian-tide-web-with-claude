# Two rulings added to the 50, December 31, 2026

The owner settled two points that the [50 rulings](owner-rulings-2026-12-31.md) left open. These win over anything older.

## 32. Evolution

In the owner's words:

> Creatures: an Evolution raises the Creature's actual Attribute. 45 with a 10-point increase becomes 55. Races: an Evolution raises only the Attribute's maximum. The actual Attribute doesn't change. Someone with 45 Strength and a new maximum of 55 still has 45, and can now advance up to 55. This applies to player characters and to NPCs that have a Race.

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
- **A Race** changes only the maximums. They are set on the evolved Race, under **Attribute Caps**. The path between two Races no longer has Attribute changes to fill in.
- The review before an Evolution says it for each Attribute: "Strength: stays 45. Maximum: 45 → 55."
- An Attribute above the new maximum stays as it is and can't advance.
- A path written before this ruling may still list an Attribute change. It is shown, isn't applied, and can be removed.
- **Return to the earlier Race** keeps what was earned since. For an Evolution made before this ruling, it still takes back exactly what that Evolution gave.
- Health, movement and magic steps on a path work as before.
- A Race can't evolve into a Creature, nor a Creature into a Race. The site refuses it, so no rule was needed.

Code: `src/features/races/race-evolution-transition.ts`, `src/features/evolutions/evolution-execution-service.ts`. Proof: `tests/platform/evolutions.test.mts`.

### Still open

- **A Creature the G.O.D. changed by hand.** One with 26 Strength instead of 22 evolves into one with 30. It gets 30, and the G.O.D. is warned first. Should it keep the extra 4 and get 34?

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
