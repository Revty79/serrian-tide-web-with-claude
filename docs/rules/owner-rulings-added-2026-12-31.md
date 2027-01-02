# Rulings added to the 50, December 31, 2026

The owner settled points that the [50 rulings](owner-rulings-2026-12-31.md) left open: [32, Evolution](#32-evolution), [35, carrying too much](#35-carrying-too-much) and [36, armor layers](#36-armor-that-can-be-layered). New are [Dodge](#dodge), [Spells that grow](#spells-that-grow), [bonuses and penalties of Spells](#bonuses-and-penalties-of-spells), [bonuses and penalties in a fight](#bonuses-and-penalties-in-a-fight) and [who some Spells reach](#who-some-spells-reach). These win over anything older. What they left open was settled on [January 1, 2027](owner-rulings-2027-01-01.md).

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
- An Attribute above the new maximum stays as it is. Each further point [costs double](owner-rulings-2027-01-01.md#attributes-past-the-maximum).
- A path written before this ruling may still list an Attribute change. It is shown, isn't applied, and can be removed.
- **Return to the earlier Race**, or to a companion's earlier Creature, keeps what was earned since. For an Evolution made before this ruling, it still takes back exactly what that Evolution gave.
- Health, movement and magic steps on a path work as before.
- A Race can't evolve into a Creature, nor a Creature into a Race. The site refuses it, so no rule was needed.

Code: `src/features/races/race-evolution-transition.ts`, `src/features/evolutions/evolution-execution-service.ts`. Proof: `tests/platform/evolutions.test.mts`.

### Still open

- **A companion that also grows a Size.** Decided since: Size doesn't multiply its Attributes. The site still does, from Small to Medium 20 Strength counts as 20 instead of 15. 79 of the 92 Creature Evolutions grow a Size. The owner wants Evolutions finished after launch.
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

## 36. Armor that can be layered

The owner confirmed the three layers **Padding**, **Mail** and **Plate**, and asked for a way to say that a piece can be layered.

- An armor Item has the choice **Can be layered**: not set, or yes as padding, mail or plate.
- Admin → System → **Armor layers** has all armor of the site in one list. Where a name already says it, such as Padded Vest or Chain Shirt, a layer is suggested. Nothing counts until an administrator saves.
- Rulings 36 and 37 stay as they are: different layers add up, and two pieces on one layer can't be worn over the same part. For a piece that isn't set, the G.O.D. decides.

Code: `src/features/items/armor-layers.ts`, `src/platform/system/armor-layers.ts`. Proof: `armor-layers.test.ts`, `tests/platform/libraries.test.mts` and `rulings.test.mts` 36.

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

## Spells that grow

The owner: if the description says that a Spell gets stronger with its caster, it must. The cost doesn't go up. There is a whole system for it already.

- **33 Spells** now have what their text says for each level, as steps of that system (Progressive Spell). `data/spells/growth.json` has them. Admin → System → **Spells that grow** shows each level beside the owner's text, and sets them with one button after a backup. It comes after **Spell amounts** and **Allies and enemies**.
- Each costs the same at every level.
- A level whose text says nothing keeps what the nearest described level does. Where the text offers a choice, the first one is used.
- Some parts were wrong before they could grow, and are put right with it: bonuses stored as 5 steps of 5% where the text says 5%, a missing Initiative or resistance bonus, the kind of damage, and a number of people. Mana follows the parts. 15 Spells get cheaper. Three get dearer: Aria of Sacred Union (43 to 53, as on the sheet), Ballad of Shared Triumph (16 to 18) and Revelation Aria (25 to 26).
- **Concordance of One Heart** is marked as growing, but no level has a text. It stays the same at every level.

These numbers are not in the texts. The site chose them from the Spells next to them, and the owner has accepted them:

| Spell | Level | Chosen |
|---|---|---|
| Healing Chorus | High Master | 6 Health within 30 ft |
| Carnival of Courage | High Master | A cone of 50 ft |
| Aria of Sacred Union | Apprentice, Master, High Master | 1, 2 and 3 Soak and Initiative in a cone of 30, 60 and 90 ft |
| Tempest Crown | Apprentice | 5% defense for the caster |
| Tempest Crown | Grand Master | 3 lightning damage to an enemy who hits an ally in the aura |
| Arcane Imbuement | Master | Up to 2 Items |

Code: `src/features/spell-construction/spell-growth.ts`. Proof: `spell-growth.test.ts`, `tests/platform/spell-amounts.test.mts`.

## Bonuses and penalties of Spells

*The counts and prices here are from before the [rulings of January 1](owner-rulings-2027-01-01.md#what-spells-give), which changed 34 of these Spells and added six.*

The owner: "they need to match what the text says so if it gives +5% it needs to give +5 not +25% etc."

The import kept +5% as 5, and the game counts 5% for each. So Force Buckler gave 50% instead of 10%.

- **41 Spells** had this wrong and are put right. `data/spells/bonuses.json` has them. Admin → System → **Bonuses and penalties** shows each one before and after, and corrects them with one button after a backup. It comes last, after the other Spell lists on that page.
- The number comes from the Spell's text. Three have it in another line of the owner's sheet: Eclipse of Eternity, Gleam and Veil of Shadowstep.
- In ten of them a penalty or bonus was too small and goes up. Symphony of Alignment takes 20% off its enemies, not 5%.
- **Half is 50%.** The owner: "half is actually 50% so halves would not be 15 … it would mean if fire damage is 10 you would take 5." Tide Wall counted as 15% and now halves damage from fire. That is the damage itself, not a bonus on a roll. Bubble Veil does the same beside its 15% damage resistance, and now says so. The G.O.D. halves the damage.
- Worldstorm has no number anywhere. Its fatigue stays −25%.
- **Spells that gave too little are put right as well.** The import used 1, which is 5% or 1 point, for a part it couldn't read, such as the −15% of Cacophony of Nightmares. The owner: "yes lets make that happen". With these, 85 Spells on the list give more than before in some part.
- Mana follows the parts. Of the 160 Spells on the list, 74 get dearer, 40 cheaper, and 46 cost the same. 50 now cost exactly what the owner's sheet says, Force Buckler 7 among them. The largest change is Cataclysm of Grief, from 50 to 67. Its sheet says 104.
- A bonus costs the same as a penalty of the same size. The owner: "if something causes a +5% or -5% it shouldnt change the price for being positive or negative". It was already so, for percentages, points and Initiative.

## Bonuses and penalties in a fight

The owner: "do we have it built so that we can apply a negative effect that would be important to know right now.... if not we need to make sure that we get that fixed".

It was only half built. A Spell named its bonus and the G.O.D. wrote it down. Nothing counted it. Now the site does:

- **181 Spells say what each bonus and penalty does**: the 160 above and 21 that grow. When such a Spell lands, everyone it reaches gets it, allies and enemies each their own. `data/spells/bonuses.json` and `growth.json` have them, and the same two buttons set them.
- **What it can change:** attack rolls, defense rolls, Dodge rolls alone, every roll, the next roll only, damage, Soak, Initiative, movement and the six Attributes. Each shows by itself in the roll, and they add up (ruling 46).
- **What the site can't count** is shown on the person as a condition, in the Spell's own words, and the G.O.D. applies it: morale, resistance, hiding, magic power and the like.
- **How long:** what the Spell's own text says. Where it names no time, the duration in the Spell creator counts: one Round or step, then the Lingering steps. Genesis Dominion and Genesis Metamorphosis say Lingering (6) and (4), which are Rounds.
- **The G.O.D. can give anyone a bonus, penalty or condition** in a fight, and take it off: **Manage participant**. So whatever was forgotten or invented at the table counts as well.
- **Everyone reads their own** on the fight panel, with what is left of it.
- A Spell part changes one thing, and can give a condition beside it. It can stay the same for every success. This is in the Spell creator, under **Runtime Effect**.
- **Outside a fight** nobody counts Rounds or steps. A bonus that lasts for some is named, and the G.O.D. decides how long it helps.
- A number without a percent sign on a roll, such as "+2 to attack rolls", is counted as 2%.

Seven Spells stay with the G.O.D., because their text doesn't say what the bonus is: Attune Item, Mental Suggestion, Metabolic Purge, Psychic Domination, Resize Trinket, Thread of Fate and Whisper of Tongues. So does Arcane Imbuement, where the caster chooses one. Heart’s Whisper ends a fear instead of giving something.

Code: `src/features/active-state/roll-modifiers.ts`, `src/features/tabletop-battle/lasting.ts`, `src/features/spell-construction/mechanical-effects-adapter.ts`. Proof: `tests/platform/lasting.test.mts`, `amount-corrections.test.ts`, `roll-modifiers.test.ts`.

## Exclude Target and Include Target

Two new modifiers for Spells. The owner: **Exclude Target** "leaves someone out of a Spell that would reach them". **Include Target** "adds someone the Spell wouldn't reach, like a newcomer in a mass heal for allies only". Each costs 2 Mana for the first person and 1 for each one after: 2, 3, 4 and so on.

- **In the Spell creator** both are under **Modifiers**, for the whole Spell, with the number of people.
- **In a fight** the caster says who, when they choose the Spell. The area passes over the people left out, and reaches the people added wherever they stand. The caster has to see whoever they add, as with any target.
- **Someone added counts for the Spell's side.** A newcomer to a heal for allies is healed as an ally. When a Spell has parts for both sides, the caster says which. Only this one Spell treats them so.
- **The G.O.D. still has the last word** when the area lands.
- **Outside a fight** there is no map. The caster chooses everyone in the area, and the window says how many may be left out or added.
- Neither adds a target to a Spell without an area. That is what Multi-Target is for. The Spell creator says so.
- They have no level of their own. The Spell's level depends on how it is made.

Code: `data/spellRules.ts` and `spell-target-groups.ts` in `src/features/spell-construction`, `src/features/tabletop-battle/magic.ts`, `landing.ts`. Proof: `tests/rules/weapons-and-magic.test.ts`, `tests/rules/areas.test.ts`, `tests/platform/rulings.test.mts`.

## The Spell calculator at the table

The owner: "A popup window like the other tabletop tools: pick a Spell, it opens, and you change it during play. Only for creating a Spell on the fly or altering one the character already knows, never for casting any Spell in the game. It uses the Spell creator's prices. Taking a part out lowers the cost by what that part cost. Concentration keeps working as it does in the creator now."

**Tools → Spell calculator**, for a player with their own Character and for the G.O.D. with anyone in the Scene.

- **What can be picked:** the Spells this Character knows, from their Skills or their Spellbook, and **New Spell**. The server refuses anything else.
- **Price of a changed Spell:** what it costs now, plus what its new parts cost, less what the parts taken out did. The Mana, the Initiative and every difference show while it is changed. Level and Mana reductions count as always.
- **A Spell that grows** opens as it is at the caster's level.
- **What a part does follows its size.** A Buff of 2 that gives +10% gives +15% at 3. When that doesn't come out even, the G.O.D. says what it gives. Nobody can send an effect that the price doesn't pay for.
- **Ready this Spell** keeps it for casting. Each Character has one ready at a time, and it stays until they make another or put it away. The Spell on their sheet never changes.
- **Casting it:** outside a fight with the button in the window. In a fight it is under **Weapons, items & powers**, marked (changed) or (new). One that has begun goes on as it was, whatever is made ready after it.
- **The roll:** a changed Spell rolls its own Skill. A new one rolls its Sphere, Discipline or Resonance, as [settled later](owner-rulings-2027-01-01.md#spells-made-or-changed-at-the-table). From then on it works like any Spell: successes count, and the last digit of the roll says where it hits.

**What limits a new Spell** are the rules the site already had for casting a Spell that one doesn't have: +25% Mana with its Sphere, Discipline or Resonance, +50% without, and +75% for someone who already has as many as their Intelligence allows. Nothing limits the level of a Spell made on the fly. Its price rises with it.

Code: `src/features/spell-construction/at-the-table.ts`, `src/features/tabletop-spells`. Proof: `at-the-table.test.ts`, `tests/platform/table-spells.test.mts`, `tests/journeys/play.mjs`.

## Who some Spells reach

Ten Spells were left alone at first. The owner: **Maelstrom Vortex** affects everyone in it. **Terror Pulse** does what it says and affects all. **Chrono-Stasis Field** does what it says. The others follow their own text as well.

| Spell | What the site does |
|---|---|
| Maelstrom Vortex | Everyone, allies too. Its text now says "everyone" instead of "enemies" |
| Terror Pulse, Chrono-Stasis Field | Everyone, as they already did. The caster leaves up to 3 allies out of the Field, with Exclude Target |
| Eclipse Shroud, Eternal Dreamfall, Genesis Metamorphosis, False Idol, World's Whisper, Eternal Citadel, Reality Bastion | Each part has its side. The last four had parts missing, which **Bonuses and penalties** adds |

Code: `data/spells/sides.json`, `src/features/spell-construction/spell-sides.ts`.
