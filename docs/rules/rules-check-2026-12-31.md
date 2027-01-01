# Rules check, December 31, 2026

Every game rule that the site works out by itself was compared with the owner's rulings in this folder and with the original site. Expected numbers were worked out by hand first, then compared with what the game does.

- **The arithmetic was right.** Rolls, successes, damage, protection, Initiative, movement, Skills, Health, mana, money, weight and Experience all give the right numbers.
- **Fourteen things around the numbers were wrong.** They are fixed here. The original site has the same mistakes.
- **Some rules needed the owner's word.** They are numbered below. The owner answered 25 of the 26 on the same day, most of them in [the 50 rulings](owner-rulings-2026-12-31.md). Question 2, mana and levels of Spells, is still open.
- **For the main site:** [for-the-main-site-2026-12-31.md](for-the-main-site-2026-12-31.md) lists the fourteen corrections and what the live fight still lacks, with places in the code and proof.

The proof is in `tests/rules/` (the numbers) and `tests/platform/fights.test.mts` (whole fights on a real database).

## Fixed

| # | What was wrong | Example | Now |
|---|---|---|---|
| 1 | Bleeding, poison, fire, gas and traps took Health but never knocked anyone out, killed them or disabled a limb | A trap takes a head to −1 and the person keeps fighting | The same Health rules apply, whatever did the damage |
| 2 | Damage to the whole body only looked at total Health | A head with 8 Health takes 10 from an explosion. Nothing happened | Every part is checked. A body that is all one part uses its total |
| 3 | A new fight ignored the Health people arrived with | Someone who died in the last fight could act in the next | They arrive unconscious, dead or without the limb |
| 4 | Two people choosing at the same moment could block each other, depending on who clicked first | Someone who arrives late with more Initiative chooses, and the next choice is refused | Either order works |
| 5 | A move stopped exactly between two squares also charged for the square never entered | 12 Initiative, two steps of 2, grabbed after the first: 8 left | 10 left |
| 6 | An unfinished attack still hit someone who had left the fight | The target runs through a gate and is hit anyway | The G.O.D. decides whether it still reaches them |
| 7 | Nobody could leave while choices were sealed, or while paralyzed or unconscious | A friend can't be carried out | They can. A choice aimed at them is made again, at no cost |
| 8 | Sustained fire longer than its ammunition stopped the clock for everyone | 5 rounds, 3 for each Initiative, firing for 3 | At most 2 Initiative can be chosen, with the reason shown |
| 9 | Saved Creatures rolled every Attribute as 25 | A Creature with Strength 50 needed 75 instead of 50 | Their own Attributes, multiplied by Size |
| 10 | Spells, psionic Skills and reverberations made on the site could never be learned | Any new Spell | The level comes from how it was built |
| 11 | Skills given by a Race didn't count until the sheet was saved again | After an Evolution to a new Race | They count at once |
| 12 | A purse that didn't divide into coins stopped the G.O.D. from saving the sheet | 122 credits with coins of 100 and 10 | It saves. The leftover 2 stay in the purse (question 8) |
| 13 | An archived Character could still spend Quintessence | | They can't |
| 14 | After a Campaign changed hands, a trap set by the old G.O.D. made moves fail | Stepping on it gave an error | Moves work, and the old trap does nothing. The new G.O.D. removes it and places it again |

Some wording was wrong too: the aiming label, the Static Assignment note for Spells, and two help texts.

### Choices made while fixing these

They follow the rulings, but no ruling says them in so many words. Say so if one is wrong.

- Leaving is refused only while a tie or a ruling is waiting, or when shots already fired still have to be worked out.
- A sealed choice aimed at someone who has just left is opened again. Nothing was spent, and everyone else's choice stays sealed.
- A target who left still counts for what the action costs. The attacker gets nothing back.

## Answered on December 31

- **A body that is all one part.** A Character like that is incapacitated at 0 and dead at −1, as a Creature is.
- **Prices below the smallest coin (question 8).** Keep the exact amount, and show clearly what is left over. The purse shows whole coins and then the rest (`9 Mark · 0.85 Mark left over`). A price is written with the smallest coin (`0.15 Mark`). A live Shop used to refuse such a purchase. Now it goes through, and what is left over becomes coins again as soon as there is enough of it. `src/features/characters/currency-rules.ts`, `src/features/tabletop-operations/shop-commerce-service.ts`; proof in `tests/platform/money.test.mts` and `tests/rules/characters-and-world.test.ts`.
- **Attacks without a damage number.** Give them one that fits. The game has none: all 430 Creature attacks have a number. Only the old starter list had gaps.

- **Spell damage, healing and draining (question 1).** Correct them from the owner's own text. Admin → System has a panel, **Spell amounts**, that shows every Spell before and after and corrects them with one button, after a backup. The list is `data/spells/amounts.json`, with 81 Spells; proof in `tests/platform/spell-amounts.test.mts`. What it doesn't settle is under [Spell amounts](#spell-amounts-what-is-corrected-and-what-isnt).

## The 26 questions

Checked against the owner's own libraries: 42 Races, 169 Creatures, 1,421 Skills and 1,089 Items. The last column names the [ruling](owner-rulings-2026-12-31.md) that answers a question. [What the site does with each ruling](owner-rulings-status-2026-12-31.md) says where it is built, how it was tested and what a ruling still leaves open.

### These need a decision

| # | About | Question | What the game does now | Suggestion |
|---|---|---|---|---|
| 2 | Spell level and mana | 282 of 371 Spells cost different mana in the game than on the owner's sheet, and 138 have a different level. Cataclysm is Grand Master, 150 mana on the sheet, and High Master, 51 mana in the game before its damage was corrected. Should the sheet win wherever they still differ? | Learning uses the level on the sheet. Casting spends the game's mana, which follows the Spell's parts. | Yes, the sheet wins. Approved for a preview only: the owner has a comparison of every Spell. |

### Answered

| # | About | What the game did before | Answer |
|---|---|---|---|
| 1 | Spell damage and healing | The first import couldn't read many amounts and used 1 | Correct them from the text |
| 3 | Body parts that can be lost at 0 | Arms, legs, wings and tentacles only | 2, 4 |
| 4 | Creatures without a head | They never died by themselves | 3, 5 |
| 5 | Rattlesnake Venom | The G.O.D. decided each time | 29. Its effect is still not written down |
| 6 | Defending while casting | Never | 23 to 27 |
| 7 | Rolls for Special Abilities | Always | 28 |
| 8 | Prices below the smallest coin | A live Shop refused them | 38 |
| 9 | Rolled Fate Points | Any whole number was accepted | 39 |
| 10 | Damage to the whole body | A Character and a Creature were treated differently | 6 |
| 11 | Healing one body part | It raised the total for a Creature only | 7, 8 |
| 12 | Total Health at 0, head and body working | Out of the fight, not dead | 1 |
| 13 | Area Spells | The G.O.D. ticked everyone | 40 |
| 14 | Paralyzed and freed in the same Round | 6 more on top of 12 | 11, 12 |
| 15 | Awake again in the middle of a Round | No Initiative until the next | 9, 10 |
| 16 | Stopped halfway through a step | The whole step when forced, the paid part by choice | 18, 19 |
| 17 | Someone who holds | They kept the hold, whatever happened to them | 13, 15 |
| 18 | Ties when escaping a hold | The escaper's double zero always won | 16, 17 |
| 19 | One working arm and a two-handed weapon | Only the attack cost double | 20 |
| 20 | Who sees a roll | The player and the G.O.D. | 41 |
| 21 | Spending in a fight | Everything was allowed | 21 |
| 22 | Casting outside a fight | Successes weren't counted | 22 |
| 23 | A Race's highest Attribute | An Evolution could pass it | 32 |
| 24 | A trap the G.O.D. sets off | It hit Players' Characters only | 33 |
| 25 | Carrying and wearing | Never enforced | 34 to 37 |
| 26 | Numbers that were only in the original's code | | 42 to 50. All confirmed |

### Spell amounts: what is corrected and what isn't

81 of the 110 Spells that deal damage, heal or drain were wrong. All 81 are corrected. Four could not be cast at all, because their damage was in a part without a target: Cataclysm, Nightmare Dominion, Grasp of the Pale Host and Revelry Unending.

- **5 had no number in the text.** The owner said to go by the description or what is assigned, and to fix the description where needed:
  - Weapon Spark adds 1 to each hit of the weapon. The caster chooses fire, frost, lightning or arcane.
  - Pale Legion does 1 spirit damage to enemies and gives allies +10%.
  - Crown of Thorns takes 10% off will and coordination, and does 1 psychic damage each time the target resists.
  - Hive Dominion does 1 psychic damage, takes 25% off resistance and drains 1 Health from everyone in the zone.
  - Vital Wellspring heals 1, 2, 3, 5 or 10, growing with the caster's level.
- **33 other Spells grow with the caster** once an administrator presses **Spells that grow**. [The ruling](owner-rulings-added-2026-12-31.md#spells-that-grow). One more, Concordance of One Heart, has no text for its levels.
- **Bonuses and penalties of 160 Spells** are on a list of their own. Most of 41 were five times too high, because the import kept +5% as 5, and the game counts 5% for each. Others were too low. The site now counts them in a fight by itself. [The ruling](owner-rulings-added-2026-12-31.md#bonuses-and-penalties-of-spells).
- **Two parts wait for the owner.** Pale Harvest also has 1 damage that its text doesn't mention. The game has no way to share damage between allies, so the G.O.D. does that for Chain of Vitality.
- **Mana follows the parts**, so it changed for most of them. Whether the sheet's mana should win is question 2.
- **A damage part can be added to a weapon's hits, or come later.** Both are left to the G.O.D., with the amount and the condition written out.
- **Damage each Round** is still dealt once when the Spell is cast. The part says when it repeats.
- **Bonuses in percent** are written as a bonus. What 5% or 10% of a small amount is stays a question.
- **Types** are set only where the text names one the game has. Lightning, water, necrotic, psychic, sonic and resonant are in the description.
- **Numbers of targets** are untouched. Titan's Grasp and Chain of Vitality reach two, and their texts say four and three.

## In the rulings, but not in the live fight yet

The game doesn't pretend these work. The G.O.D. handles them by hand. The main site's live fight doesn't have them either. Its older combat screen has some of them. What was built since is on [the page of fight rules](fight-rules-2027-01-01.md).

- Moving as part of a Dodge, and changing between walking and flying in the middle of a fight.
- Starting your own action later after a Hold. A Hold can only answer someone else's.
- Bringing someone back from the dead with the right Spell during a fight.
- An NPC giving up, with its award.
- A message to the G.O.D. and the Player when someone is knocked out, killed or loses a limb. What a trap, poison or gas does is in the combat log. After an attack it is only in the record of that attack and in the person's state.
- Going back to an unfinished fight in another Scene.
- Counting the uses of a Creature's abilities, and anything a Special Ability does besides its number.
- Delayed release, backlash, components and surroundings for Spells. They change the cost only.

## Checked and right

Each line is a test in `tests/rules/`.

| Area | Rules |
|---|---|
| Rolls | Reading two dice, meeting or beating the target, extra successes, targets below zero, 01 and double zero, high or low |
| Attack and defense | Comparing successes, ties, Dodge at 1, the cost of a Block or Parry and what it charges the attacker, several defenders |
| Damage | Weapons, extra successes, fixed and per-success Spells, healing, where a hit lands, each kind of protection |
| Injury | Head, whole-body and limb limits, one lost hand or leg |
| Rewards | Experience split three ways, Encounter awards, when a Creature or NPC counts as beaten |
| Time | Initiative, carrying it over, debt, late arrivals, leaving and returning, pausing, sealed choices, simultaneous actions, conflicts |
| Paralysis | Freezing, the share on recovery, resuming or giving up an action |
| Movement | Real distance on squares, diagonals, corners, injuries, being stopped, two people reaching one square |
| Grappling | Cost, escaping, what someone held may still do |
| Firearms | Readiness, aiming, bursts, sustained fire, magazines, loading, bows and crossbows |
| Spells | Successes, progressive tiers, casting time, mana, effects that last |
| Characters | Attributes, Health, Initiative, movement, magic, Skill targets on the sheet, on paper and at the table, creation limits, random Characters |
| Advancement | Experience and Quintessence costs, Special and Derived Abilities |
| Things and money | Coins, Shop prices, packs inside packs, time in a pack, liquids |
| Races and Creatures | Evolutions and returns, requirements, Forms, Size, Challenge Rating |
| The map | Light, night sight, shared sight, fog, handling traps |
| Privacy | Who can read each roll and the combat log |
