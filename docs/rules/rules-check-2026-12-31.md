# Rules check, December 31, 2026

Every game rule that the site works out by itself was compared with the owner's rulings in this folder and with the original site. Expected numbers were worked out by hand first, then compared with what the game does.

- **The arithmetic was right.** Rolls, successes, damage, protection, Initiative, movement, Skills, Health, mana, money, weight and Experience all give the right numbers.
- **Fourteen things around the numbers were wrong.** They are fixed here. The original site has the same mistakes.
- **Some rules need the owner's word.** They are numbered below, with the status of each. The game keeps working as it did until each one is answered. No answer is not a yes: a rule that is pending has not been approved.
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

- **Spell damage, healing and draining (question 1).** Correct them from the owner's own text. Admin → System has a panel, **Spell amounts**, that shows every Spell before and after and corrects them with one button, after a backup. The list is `data/spells/amounts.json`; proof in `tests/platform/spell-amounts.test.mts`. What it doesn't settle is under [Spell amounts](#spell-amounts-what-is-corrected-and-what-isnt).

## Questions for the owner

Checked against the owner's own libraries: 42 Races, 169 Creatures, 1,421 Skills and 1,089 Items. An earlier version of this page counted the old starter list by mistake, so its numbers no longer count.

### These need a decision

Questions 1 and 8 are answered above. Question 2 is approved for a preview only: the owner has a comparison of every Spell. The others are pending owner review.

| # | About | Question | What the game does now | Suggestion |
|---|---|---|---|---|
| 1 | Spell damage and healing | Many Spells don't do what your own Spell text says, because the first import couldn't read the amounts. Eternal Black Sun says 5 damage a round, and the game counts 1. Edge Sigil should add 6 damage to a weapon, and the game treats it as 1 damage to the target. May I correct them from your text? | **Answered:** yes, from the text. | |
| 2 | Spell level and mana | 282 of 371 Spells cost different mana in the game than on your sheet, and 138 have a different level. Cataclysm is Grand Master, 150 mana on your sheet, and High Master, 51 mana in the game. After question 1 is fixed, should your sheet win wherever they still differ? | Learning uses the level on your sheet. Casting spends the game's mana. | Yes, your sheet wins. See the tab Spell level and mana. |
| 3 | Body parts | Which of these can be disabled at 0 Health, like an arm or a leg? Tail (80 Creatures), Neck (18), Claw (7), Foot (6), Fin (4), Fin Skirt (3). | None of them. | Tail, Claw, Foot, Fin and Fin Skirt. Not Neck. |
| 4 | Creatures without a head | What kills them? Seven have no head: Bulwarkrab, Dunepinch, Geodaclaw, Glasscarap, Pocklet, Sailcarap and Teacarap. Threadlet, Loomtail and Tapestrix have a Cephalothorax instead. Does that count as a head? | At 0 total Health they are out of the fight. They never die by themselves. | Dead at -1 total Health. A Cephalothorax counts as a head. |
| 5 | Rattlesnake Venom | What does the poison do? Your text says "exact poison resolution remains to be defined". It is the only one of 138 Creature abilities without an effect. | The G.O.D. decides each time. |  |
| 6 | Combat Casting | At what level can someone defend while casting? Your text says it depends on mastery, but gives no levels. | Never. |  |
| 7 | Special Abilities | Do they need a roll? A Changeling starts with Glamour Shift 5, which would need 95 or more. | The number is worked out, but the printed sheet leaves it out. |  |
| 8 | Prices below the smallest coin | What happens to the change? 85 items cost part of a credit, such as a .22 LR cartridge at 0.15. In one of your Campaigns the smallest coin is 1 Mark. | **Answered:** the change is kept and shown as left over. | |
| 9 | Rolled Fate Points | Which die is rolled? Two of your five Campaigns use "Rolled". | Any whole number is accepted. |  |

### Spell amounts: what is corrected and what isn't

81 of the 110 Spells that deal damage, heal or drain were wrong. 76 are corrected. Four of those could not be cast at all, because their damage was in a part without a target: Cataclysm, Nightmare Dominion, Grasp of the Pale Host and Revelry Unending.

- **5 have no number in the text**, so they stay as they are: Weapon Spark, Vital Wellspring, Pale Legion, Crown of Thorns and Hive Dominion.
- **Two parts wait for the owner.** Pale Harvest also has 1 damage that its text doesn't mention. The game has no way to share damage between allies, so the G.O.D. does that for Chain of Vitality.
- **Mana follows the parts**, so it changed for most of them. Whether the sheet's mana should win is question 2.
- **A damage part can now be added to a weapon's hits, or come later.** Both are left to the G.O.D., with the amount and the condition written out.
- **Damage each Round** is still dealt once when the Spell is cast. The part says when it repeats.
- **Bonuses in percent** are written as a bonus. What 5% or 10% of a small amount is stays a question.
- **Types** are set only where the text names one the game has. Lightning, water, necrotic, psychic, sonic and resonant are in the description.
- **Numbers of targets** are untouched. Titan's Grasp and Chain of Vitality reach two, and their texts say four and three.

### Pending owner review

The game keeps doing what the middle column says for now. None of it has been approved.

| # | About | What the game does now | Suggestion |
|---|---|---|---|
| 10 | Damage to the whole body | Hellstorm Crucible burns everyone in it for 4. A Character loses 4 from the total and 4 from every body part. A Creature loses 4 from the total only. | Treat Creatures like Characters. |
| 11 | Healing one body part | For a Creature it also raises total Health. For a Character it doesn't. | Raise the total for both. |
| 12 | Total Health at 0, head and body still working | Out of the fight, not dead. |  |
| 13 | Area Spells | They take Health from everyone the G.O.D. ticks. In September you said to only report the damage until there was a map. | Keep it, now that there is a map. |
| 14 | Paralyzed and freed in the same Round | Someone who already got 12 Initiative this Round gets 6 more, so 18. | Stay at 12. |
| 15 | Knocked out, then awake in the middle of a Round | They get no Initiative until the next Round. |  |
| 16 | Stopped halfway through a step that costs 3, with 1 spent | They pay 3 when someone grabs them, and 1 when they give the step up. |  |
| 17 | Holding someone | The holder can walk away, attack someone else or be paralyzed, and still keep the hold. |  |
| 18 | A tie when escaping a hold, where the escaper rolled double zero | The escaper gets free. Your newest ruling says ties go to the defender. |  |
| 19 | One working hand and a two-handed weapon | Attacking takes twice as long. Drawing and reloading don't. |  |
| 20 | Rolls in a fight | A Player's roll is seen by that Player and the G.O.D. The website always rolls, never real dice. |  |
| 21 | Experience and Quintessence | Players can spend them during a fight. |  |
| 22 | Casting outside a fight | A Spell always does its basic amount. Successes aren't counted. |  |
| 23 | A Race's highest Attribute, such as Strength 55 for a Dwarf | It is the limit for life. Quintessence can't go past it. An Evolution can. |  |
| 24 | A trap the G.O.D. sets off | It hits only the Players' Characters, not NPCs. |  |
| 25 | Carrying and wearing | The most someone can carry is shown but never enforced. Three suits of armor can be worn at once. |  |

### Pending owner review: numbers without a ruling

26. **These numbers are only in the original's code. No ruling mentions them, and the owner has not confirmed them:**
    - Range: 10 easier at short, no change at medium, 10 harder at long.
    - Casting in a fight takes half the mana as Initiative, rounded up.
    - Better practitioners pay less mana.
    - Quintessence: 5 for an Attribute point, 10 for a Fate Point, 25 for a quarter step, 1 for 10 Experience.
    - Changes to the same number are added together.
    - One bullet hits for each success, and each defense success removes one.
    - The ones die chooses where a hit lands.
    - Dexterity or Movement that comes back while someone is in debt counts at once, not from the next Round.
    - Protection comes off in this order: armor, resistance, natural Soak, temporary Soak. It rounds up once at the end.

### Ties when someone breaks out of a hold (question 18)

Checked against the December 29 ruling, "defender priority on matching results". The holder is the defender.

| Case | Now | Follows the ruling? |
|---|---|---|
| Both have the same number of successes | The holder wins | Yes |
| Both roll the same number, even if the escaper has more successes | The holder wins | Yes |
| Both miss | The holder wins | Yes |
| The holder rolls double zero and it is a tie | The holder wins | Yes |
| The escaper rolls double zero but has fewer successes | The holder wins | Yes, it is no tie |
| **The escaper rolls double zero and it is a tie** | **The escaper gets free** | **No** |
| Both roll double zero, both roll 01, or one of each | The G.O.D. decides | No ruling covers it |

The one exception comes from an older rule in `initiative-runtime-contract.md`: an attacker's double zero wins a tie. It is in `compareAttackAndDefense` (`percentile-resolution.ts`), which ordinary attacks use as well, and `grappleResult` (`round-continuity.ts`) takes it over. Following the ruling only needs a change in `grappleResult`; attacks would keep their exception. Nothing was changed, because question 18 is pending. Proof: "every kind of tie in a hold" in `tests/rules/rolls-and-damage.test.ts`.

Starting a hold is never settled by dice. The G.O.D. decides it.

## In the rulings, but not in the live fight yet

The game doesn't pretend these work. The G.O.D. handles them by hand. The main site's live fight doesn't have them either. Its older combat screen has some of them.

- Called shots.
- Moving as part of a Dodge, and changing between walking and flying in the middle of a fight.
- Starting your own action later after a Hold. A Hold can only answer someone else's.
- Dragging someone who is held. The rulings mention it without saying how it works.
- Bringing someone back from the dead with the right Spell during a fight.
- An NPC giving up, with its award.
- A message to the G.O.D. and the Player when someone is knocked out, killed or loses a limb. What a trap, poison or gas does is in the combat log. After an attack it is only in the record of that attack and in the person's state.
- Going back to an unfinished fight in another Scene.
- Checking a Spell's range against the map.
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
