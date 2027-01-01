# Rulings of January 1, 2027

The owner answered the questions that the Spell work left open. These win over anything older. Quotes are the owner's words.

## Bonuses and penalties

| Question | The owner | What the site does |
|---|---|---|
| Percent or successes | "we may need another modification to provide a way to add either percent or successes as a buff... maybe just a check mark. If it's % cost is as it is, if it's successes it is that cost times 2" | A part that changes attack, defense or every roll has the check mark **Successes instead of percent**, in the Spell creator and in the Spell calculator. It gives one success for each increment and costs twice the Mana. "+2 to attack rolls" stays 2% |
| Accuracy | "yes it does make spells harder to land" | Casting a Spell counts as an attack roll, in a fight and outside one. −10% accuracy makes it 10 harder |
| Morale, resistance, resilience, coordination, Stealth, Perception | "they would all count as a buff or a debuff" | Each can be chosen as what a Buff or Debuff changes, at the same price as any other. The site shows it on the person, and the G.O.D. applies it |
| Several things at once | "we should make each stat lower a different debuff" | One part changes one thing. Every other thing has a part of its own, with its own price. The Spell creator says so when a part does more |
| Half of 5 | "2" | Half is rounded down |
| Outside a fight | "absolutely yes", keep it | The site names a bonus that lasts for Rounds, and the G.O.D. says when it ends |

**How successes count.** They add to a roll that succeeds. They don't turn a failure into a success. When a penalty takes the last success away, the roll has failed. The site settled this, until the owner says otherwise.

## What Spells give

"yes if they are missing things let's get that fixed, use the spell descriptions or notes to decide what they get."

- **34 Spells** on the list of bonuses and penalties and **four that grow** (Eternal Jubilee, Aria of Sacred Union, Tempest Crown, Revelry Unending) now have a part for each thing their text names. That includes False Idol, World's Whisper, Eternal Citadel, Reality Bastion, Wrath Unleashed, Rage Dominion and Concordance of One Heart.
- **Mana follows the parts.** It goes up where something was missing, and down where one part had been counted several times:

  | Spell | Before | After | | Spell | Before | After |
  |---|---|---|---|---|---|---|
  | Genesis Dominion | 93 | 102 | | Rage Dominion | 96 | 80 |
  | Genesis Metamorphosis | 53 | 72 | | Wrath Unleashed | 18 | 37 |
  | Concordance of One Heart | 124 | 118 | | False Idol | 34 | 40 |
  | Eternal Dreamfall | 60 | 67 | | Revelation of Eternity | 68 | 53 |
  | Eclipse Shroud | 24 | 26 | | Chrono-Stasis Field | 24 | 28 |

- **Lingering is counted in Rounds.** "genesis dominion is 6 lingering rounds ... as well as 4 for metamorphosis". So Genesis Dominion lasts its own Round and 6 more, and Genesis Metamorphosis its own and 4 more.
- **Chrono-Stasis Field** has Exclude Target for its 3 allies. "ya why not"
- **The numbers the site had chosen** for the Spells that grow are accepted: "we will just say yes accept them. as I play with things and test things I may mod things."
- Flaming Dart and Stone Pebble still do their damage for each success from Master on.
- **A Target inside an area.** A container may hold five parts at most. Where more are needed, the rest sit in a Target container inside the area. It reaches everyone in the area that its parts are for, not one person.

A site where the earlier lists were used already is recognized. Admin → System → **Bonuses and penalties** and **Spells that grow** show what changes from there. A Spell that somebody has changed by hand is left alone and named.

## Spells made or changed at the table

| Question | The owner | What the site does |
|---|---|---|
| What a new Spell rolls | "spells are considered a tier 3 spell, in ways that roll is configured the same way" | It rolls like a tier 3 Skill that someone hasn't learned: its Sphere, Discipline or Resonance, and without that the Skill at the top of their magic, such as Spellcraft. Only someone with none of these asks the G.O.D. |
| How many Spheres | "this is determined by intelligence ... most likely as max spheres... we don't ever work with spell slots" | Max Spheres of their Intelligence, from the Attribute table. Nobody has to tick a box. The word slot is gone |
| A changed Spell | "only if it gets changed and named as an alteration does it become new". "if it is an alteration to a spell they know the 25% does not count" | It never costs the extra 25%, however much is changed |
| A Spell above their level | "actually yes they can, but they may not be able to cast it, and if they do it may kill them" | Allowed. What happens to them isn't decided, see below |
| Level of Exclude Target and Include Target | "it doesn't matter.... spell level depends on the spell construction" | Nothing to set |

Max Spheres also counts for Disciplines and Resonances, each kind by itself. The site settled this, until the owner says otherwise. It only sets the price of a new Spell. Nothing stops someone from learning more.

## What a G.O.D. owns

"if someone running a game invites someone to play their game, the player gets to use whatever that god owns but only in that god's campaign... they can not use it in their own."

- A Campaign offers what is official, what its G.O.D. made, and what its G.O.D. has from the Shop: Races, Creatures, Skills, Derived Abilities and Items. Everyone who plays there uses it.
- In a Campaign of their own, a player has only what is official and what they own.
- One place showed more: the Spheres, Disciplines and Resonances for a player's own Spell were everyone's. Now they are the Campaign's, and the server refuses another. A Spell that has one already keeps it.

## Companions

"for companions, no it does not, only if they are a normal creature." A companion's Attributes aren't multiplied when it grows a Size. The owner will work on Evolutions after launch, so this is built then, together with a limit before the first Evolution.

## Still open

- **A Spell too hard for its caster:** what "may kill them" means in numbers.
- **Max Spheres:** whether it also holds for Disciplines and Resonances, and whether Character creation should stop at it.
- **Armor layers** of leather, vests and suits. The owner looks at them in Admin → System → **Armor layers**.
- These stay with the G.O.D., because nothing says how much they give: Attune Item, Mental Suggestion, Metabolic Purge, Psychic Domination, Resize Trinket, Thread of Fate, Whisper of Tongues, Seal of the Eclipsed Gate, and the extra parts of Pale Harvest.

Code: `src/features/active-state/roll-modifiers.ts`, `src/features/tabletop-operations/percentile-resolution.ts`, `src/features/spell-construction/amount-corrections.ts`, `src/features/characters/spell-roll.ts` and `spell-framework-skills.ts`, `src/features/tabletop-spells/model.ts`, `src/features/catalog-visibility/campaign-catalog-access.ts`. Proof: `percentile-resolution.test.ts`, `amount-corrections.test.ts`, `spell-growth.test.ts`, `spell-target-groups.test.ts`, `at-the-table.test.ts`, and `lasting`, `spell-amounts`, `table-spells` and `creations` in `tests/platform/`.
