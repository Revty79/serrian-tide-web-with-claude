# Fight rules of January 1, 2027

The owner answered what was open about the eleven rules that the live fight didn't have ([the list](for-the-main-site-2026-12-31.md#eleven-rules-not-in-the-live-fight)). These win over anything older. Quotes are the owner's words. There are no saving throws: "its a whole new beast".

Each rule has a test in `tests/platform/fight-rules.test.mts`.

## Called shots

"arms 5% mod, legs 5% mod, chest no mod, head 10% mod... not difficult." "on a called shot, for ranged weapons, any ranged weapons, you get your dex mod added to the damage. for a melee weapon no extra damage, just how it rolls out."

- **Where to aim** is a choice in the review of every attack. It lists the parts the target has, each with what it costs. The roll is that much harder, and a hit lands there. Without a choice, the roll decides as before. A player needs nobody's permission.
- **The head is 10%. Arms and legs are 5%.** The site counts a neck like the head, and wings, tails, fins and claws like arms and legs, as it does for injuries. Everything else costs nothing.
- **Ranged:** the Dexterity modifier is in the damage once. A gun adds it only on a called shot. Every single shot adds its extra successes ([ruling](durability-2027-01-01.md#extra-successes)). A burst or automatic fire adds it to the first bullet that hits. A ranged weapon that isn't loaded and fired this way adds Dexterity to every hit already, so a called shot adds nothing twice.
- **Up close:** no extra damage.

Code: `src/features/tabletop-operations/called-shot.ts`, `firearm-attack-service.ts` and `ordinary-attack-consequence-service.ts`.

## An NPC gives up

NPCs may yield, and the G.O.D. chooses the award ([older ruling](combat-rulings.md)). A Creature can only if it was saved as somebody of its own.

- **Gives up** is under **Manage participant** for an NPC who can still act. They stay where they are, can still be reached, and do nothing more. What they were doing ends. What is already on its way to them lands.
- After the fight, their award is in the list with the fallen.
- **Fights again** ends it, and the award with it.

Code: `src/features/tabletop-battle/departure.ts`.

## A message when someone falls

The G.O.D. reads about everyone who is knocked out, dies or loses the use of a limb. A player reads only about their own Character ([older ruling](combat-limb-and-body-health-clarification-2026-09-09.md)).

- The message is at the top of the fight window. When the window is closed, its button says how many there are.
- It stays until **Mark as read**, in that browser window only. Reading it changes nothing about the person.
- **Outside a fight** a trap can do the same. The message is at the top of the tabletop then, and stays as long as it is true.
- Outside a fight, someone unconscious or dead can only talk. They don't walk, search, cast, use an item or change form, until someone heals them or the G.O.D. changes their Health. That is our reading of the rule that holds in a fight.

Code: `src/features/tabletop-battle/falls.tsx` and `read.ts`. Outside a fight: `src/features/tabletop-operations/fallen-service.ts`, tested in `tests/platform/exploration.test.mts`.

## Walking and flying

"switching modes will cost let's say 5 initiative, and they do not get the different initiative pool until the next round."

- **Change movement** is a choice for everyone who can move in more than one way. It is an action that takes 5 Initiative. Someone who is held can't.
- When it is done, they move the new way at once, at its speed. They keep the Initiative they have. From the next Round on, they get the Initiative that goes with the new way.
- This replaces [§24 of the Initiative contract](initiative-runtime-contract.md), which changed the Initiative at once.
- It isn't offered to someone whose numbers the G.O.D. set for this fight.

Code: `src/features/tabletop-battle/modes.ts` and `flow.ts`.

## Moving while dodging

"they move but still get hit if the dodge fails."

- After choosing **Dodge**, they can press **Move while dodging** and pick where they end up. They get as far as one Initiative carries them, half as far on one leg. It costs nothing on top of the Dodge's own 1 Initiative.
- They move whether the Dodge works or not. Distance doesn't save them: if the Dodge fails, the hit lands. Only the attack they dodge follows them like this.
- Everyone who answers at the same moment moves at the same moment. Two who want the same square roll for it, and after a tie neither gets it.
- On a map whose squares are longer than that distance, they stay where they are. Someone who is held can't move.

Code: `src/features/tabletop-battle/path-service.ts` and `response.ts`.

## Acting after a Hold

Someone who holds keeps their Initiative and may step in later, "for example to time a spell or an attack" ([§15 of the Initiative contract](initiative-runtime-contract.md)).

- Their choices stay on the screen while they hold: attack, cast, move, grapple, draw. They can step in whenever nothing else has to be decided first. They can't while others have choices sealed for the same moment.
- They act with the Initiative they kept, so they are ahead of everyone slower. Someone who held 23 and uses 2 is done at 21, before whoever starts at 20. Time never runs backward for it.
- Whoever they step in on can defend themselves as against any other attack: when their own Initiative is at or above the point where it is done. Somebody whose Initiative was raised past the moment can too. Someone who held 90 and uses 6 is done at 84, so a target at 60 can't answer yet, just as if they hadn't held.
- Passing is different. Who passes is out for the Round, and can't defend either. The fight says so before they confirm it.
- While an attack is on its way, anyone nearby who isn't aimed at might step in. Whether they can is for the G.O.D. to say: for each of them, or for all at once with **Nobody else steps in**. Whoever is aimed at still answers for themselves.
- The automatic helper doesn't go on by itself while someone holds and decides for themselves. It asks the G.O.D. first and names them.

Code: `src/features/tabletop-battle/state.ts` (`stepsIn`) and `declare.ts`.

## Raising the dead

"if they rule the spell successfully then the spell works... then the recipient receives the benefit." About Cycle of Rebirth: "the spell gives them time to mend wounds and heal things that will kill them again."

Two Spells do it, and nothing else undoes death. When one of them has worked, the G.O.D. chooses who comes back, or nobody.

- **Vital Wellspring**, from a Grand Master, brings back one person with 1 Health, for good. The part that killed them has 1 Health too, or they would die of it at once.
- **Cycle of Rebirth**, from a High Master or better, brings back everyone the G.O.D. names, with 5 Health, for as long as the Spell lasts. Their wounds stay as they are. The Spell doesn't say how many Rounds that is, so the G.O.D. enters it.
- While they live only through the Spell, nobody dies of their wounds, old or new. At 0 total Health they are unconscious.
- When the Spell ends there is no roll. A wound that would still kill them does. Whoever has mended enough lives.
- The Health that Cycle of Rebirth gives is only lent, and gone when it ends. What was healed meanwhile stays. So someone who died of all their wounds together has to be healed by as much as they were past 0, and a little more.
- They go on like someone who comes round, with half their normal Initiative ([ruling 10](owner-rulings-2026-12-31.md)).
- A fight can't be closed while someone lives only through the Spell. The G.O.D. ends it first, under **Take off a bonus, penalty or condition**, and their wounds decide.

Code: `src/features/tabletop-operations/combat-recovery-spells.ts`, `combat-spell-recovery-service.ts` and `combat-health-outcome.ts`.

## A second roll for 1 Quintessence

"it costs just 1 quintessence, and they get to choose between the rolls which one to keep." "it could also be a way to avoid a crit fail."

- **Any roll that doesn't count yet** can be made again, a good one too: an attack, the casting of a Spell, a defense and Combat Casting in a fight, and a check the G.O.D. asked for. In a fight that lasts until the G.O.D. resolves the action. For a check it lasts until the G.O.D. has ruled on it, or asks for the next one.
- **The roller chooses which of the two counts.** Time may go on meanwhile, but the G.O.D. can't resolve the action before they have chosen. If the player has gone, the G.O.D. can choose for them.
- It is thrown against the same number, with the same bonuses and penalties. Both rolls stay in the record.
- It can be done again and again, for 1 Quintessence each time.
- A player does it for their own Character, and the G.O.D. for NPCs. Nobody spends someone else's Quintessence. Creatures have none.
- The automatic helper doesn't resolve an action by itself while a player has failed a roll and could still make it again.
- **Not yet:** rolls that count in the same moment they are made can't be made again. Those are both sides of a hold, two who want the same square, waking up, hit locations, and Spells outside a fight.

Code: `src/features/tabletop-multiplayer/reroll.ts`. The tests are named "Second roll".

## Creature abilities with a limit

Nearly every ability in the Creature library says how often it works, most of them once in a fight. A live fight refused them all, because nobody counted.

- **The list of actions says what is left**, such as "1 left · once in a fight". When nothing is left, it can't be chosen. Every limit of an ability counts, and the tightest decides.
- A limit for a Round, a fight or a Scene opens again by itself with the next one. A limit "in all", "until the G.O.D. gives it back" or "until something happens" counts every use, in any fight.
- Beginning the action uses it. Giving the action up doesn't bring it back.
- **Give back a used ability** is under **Manage participant**. The G.O.D. picks the use and writes why.
- What most of these abilities do is written in words only. The G.O.D. carries it out, as with a Spell that is written in words.
- **Not yet:** an ability with a limit that answers somebody else's action, and one used outside a fight.

Code: `src/features/creatures/ability-limits.ts` and `src/features/tabletop-operations/creature-ability-uses-service.ts`.

## Spells that act each Round

31 Spells in the library hurt or heal "each Round", such as Hellstorm Crucible and Eternal Jubilee. A fight did it once, when the Spell landed.

- **It acts when it lands, and again as each later Round begins**, before anyone else acts. The G.O.D. resolves it like any other action. Nothing is paid again, and nothing is rolled again: the first roll counts for every Round, for its extra successes and for the part of the body it hits.
- **Who stands in the area then is reached.** Whoever walked out isn't, and whoever walked in is. Armor and Soak count each time. What the Spell does only once stays done.
- **How many Rounds** is what its own text says: "3 Combat Rounds" are three. Without a number it is one Round, so most of these Spells still act once.
- **The G.O.D. decides** each Round whether it still acts when it only lingers, when it lasts "until freed" or is renewable, and when its caster can't act. Where the G.O.D. said how many Rounds a Spell lasts, as for Cycle of Rebirth, that counts. They resolve it, or press **The Spell has ended**, which is there at any time.
- A Spell that failed or was stopped doesn't go on. When the fight ends, so does this.
- The Spell creator shows what it understood, such as "Acts each Round · 2 Rounds", beside each part.
- **Not yet:** outside a fight nobody counts Rounds, so it acts once and the G.O.D. says what follows.

Code: `src/features/spell-construction/each-round.ts`, `action-effect-plan-service.ts` and `src/features/tabletop-battle/state.ts` (`renew`). The tests are named "A Spell that".

## Venom of the Rattlesnake

"We need to make that venom work as an actual poison and cause continuing damage." It does 2 damage a Round for 3 Rounds.

- **A bite that lands does its own damage, and puts the venom in the bitten part.** As each of the next 3 Rounds begins, it does 2 Poison damage there: 6 in all, besides the bite. There is no fourth time.
- **A cure ends it early.** So does the end of the fight.
- **Armor that stops the whole bite keeps the venom out.** Once the bite is through, armor no longer helps against the venom. This holds for every poison that a hit brings along and that goes on hurting. The owner gave the numbers and hasn't said this part.
- Someone who already has a poison in them, or has something against poison, still goes to the G.O.D. first (rulings 29 to 31).
- A new site has it from the start. On a site where the Rattlesnake was imported with only the word "Venom", **Admin → System → Venom** writes it down, after a backup. A Rattlesnake that someone gave their own venom stays as it is.
- The starter library also has a Komodo Dragon, a Cobra and a Scorpion whose venom has no numbers. They still ask the G.O.D.

Data: `data/creatures/venom.json`. Code: `src/platform/system/venoms.ts` and `src/features/incoming-effects/effect-proposal-service.ts`. The test is named "Venom".

## Setting a fight aside

Play another Scene first, and then come back to the fight: "probably won't be used often, but we do need the capability".

- **Set this fight aside** is in the combat window, for the G.O.D. It works at any moment, even while someone still has to answer an attack. Everything waits exactly as it is: Initiative, unfinished actions, answers, wounds, poisons and Spells.
- **Everyone in that Scene waits too.** They can talk, read their sheets and look at the fight. Somebody in the Scene who has no part in the fight can be moved to another Scene and play there.
- **Another Scene is played as always,** and can have a fight of its own. One fight goes on at a time. Several can be set aside.
- **Come back to this fight** is in the same window, in the fight's own Scene. It goes on from the same moment.
- **Only the G.O.D. is told where a fight waits.** Their combat window names the Scene, with a link to it. Players never hear of another Scene.
- An NPC who waits in one fight can't be brought into another. A Scene or Session with a waiting fight can't be closed.

Code: `src/features/tabletop-battle/records.ts` (`shelve`) and `commands.ts` (`shelf`). The test is named "M8".

## Components of a Spell

"Components are a way to decrease the cost of a spell, not a requirement to cast it."

- **Component Requirement** in the Spell creator takes 2 Mana off for each component, as before.
- **Whoever casts the Spell says how many of them they use.** All of them is the usual choice, and gives the cost on the sheet. Each one they don't use puts its 2 Mana back. The Spell works either way.
- It is asked in a fight and on the sheet. Whether somebody has what they need is for the G.O.D. to say.
- A Spell without a component can get one for the moment in the tabletop Spell calculator, like any other part.

Code: `src/features/spell-construction/casting-terms.ts`. The test is named "M11: components".

## A Spell that waits: Release (Delayed)

"They can set it, however they can also alter it. The spell is tied to them, so it can be controlled by them. In fact in such a case the spell can be withdrawn. No Mana refund though."

- **When they cast it, the caster sets when it goes off:** as soon as it is cast, later this Round at an Initiative they choose, or in another Round, as that begins or at an Initiative.
- **Casting it is the same as always.** It takes its time and its Mana, hit points for missing Mana included, and the roll decides whether it works. Whoever can defend does so while it is being cast. If it fails, nothing waits.
- **Until then the caster can change that moment, let it go off at once or withdraw it,** whenever nobody else has to decide something first. None of it costs Initiative, and the Mana never comes back.
- **It goes off by itself,** before whoever acts at the same Initiative. It reaches whoever stands in its area at that moment.
- **Nobody else is told when it goes off.** The caster and the G.O.D. see it in the combat window.
- **It goes off even while its caster is paralyzed** (directions of December 29). They can't change it then. When the caster is unconscious, dead or gone, the G.O.D. says whether it still does.
- If they are still casting when the moment comes, it goes off as soon as it is cast.
- **After a fight no more Rounds begin.** The G.O.D. lets what still waits go off, or ends it, before the Scene goes on. Outside a fight nothing counts down, so a Spell is cast on the sheet at the moment it goes off.

That changing it costs no Initiative, and what happens when the caster is unconscious, are our reading. The owner hasn't said.

Code: `delay.ts`, `state.ts` (`release`) and `resolve.ts` (`setDelay`) in `src/features/tabletop-battle/`. The tests are named "M11: … delayed Spell".

## Backlash

"It will backlash any damage the spell was meant to cause. If the spell was not a damaging spell, it will cause certain effects, but that will be up to the G.O.D.: things like a depleted Mana pool, maybe the caster passes out."

- **Backlash Risk** in the Spell creator takes 5 Mana off, as before. Any Spell can get it for the moment in the tabletop Spell calculator.
- **When the casting roll fails, the damage the Spell was meant to cause hits its caster.** Each part of it counts once, without anything for more successes. The roll says which part of the body it hits, and armor and resistances count as against any other damage. Nobody else is hit.
- **A Spell without damage asks the G.O.D.** under **Resolve actions**: their Mana is gone, they pass out, something else, or several of these.
- **Before they commit, the caster is told what a failure would do.** They can still spend 1 Quintessence on a second roll before the G.O.D. resolves it.
- Only a failed roll strikes back. A Spell that somebody dodges or stops, or that its caster gives up, doesn't.
- It works the same on the sheet, outside a fight. Magic in an Item that rolls to work follows the same rule.
- Having Backlash Risk more than once takes more Mana off and adds nothing else. That, and that armor counts, are our reading.

Code: `src/features/spell-construction/backlash.ts` and `action-effect-plan-service.ts`. The tests are named "M11: … Backlash" and "M11: … strikes back".

## Surroundings that affect a Spell

"The G.O.D. will decide."

- **Environmental Dependency** in the Spell creator takes 3 Mana off, as before. Its words say what in the surroundings weakens or stops the Spell.
- **When such a Spell lands, the G.O.D. says what the surroundings do to it** before it is resolved: nothing, it does nothing here, or it is weaker or stronger, in percent. Nothing goes on by itself until they have.
- **For every other Spell they can say the same,** in the closed line **the surroundings** under **Resolve actions**.
- The percent changes damage, healing, bonuses and penalties, rounded to whole numbers, before armor and resistances count. What the G.O.D. carries out by hand, they change by hand.
- The Mana is spent either way. A Spell that failed has nothing to change, and Backlash isn't changed.
- The decision and its reason are in the log. For a Spell that acts each Round it holds until the G.O.D. says something else.
- On the sheet, outside a fight, the caster is told to ask the G.O.D. before they cast.

Code: `inSurroundings` in `action-effect-plan-service.ts` and `surroundings` in `src/features/tabletop-battle/resolve.ts`. The test is named "M11: … surroundings".

## Healing Spells

"Can we automate healing Spells? We automated damage causing Spells." "If it does not declare whole body healing, then it can be directed at any 1 body part, and moved to another if the effect is greater than the one part needs."

- **A Spell for the whole body** gives its amount to every injured part, as [ruling 8](owner-rulings-2026-12-31.md) says. In the Spell creator that is **Body Application: Full body**, and it [costs double](#full-body-costs-double).
- **Every other healing Spell starts with one part, and what that part doesn't need moves on** to the next, until it is used up or nothing is injured. No part gets more than it lost.
- **The caster may choose the first part** under **Heal first**, in a fight and on the sheet.
- It works by itself in a fight, on the sheet, for Creatures, over an area and in each Round that the Spell lasts.

What the owner left to us:

- Without a choice it starts where it is needed most: a Head or Neck with nothing left, then the part with the smallest share of its Health left. What is left over moves on in the same order. Damage that belongs to no part comes last.
- Everyone a Spell reaches gets the whole amount, and the same first part. Someone who hasn't got that part is healed where they need it most.
- A Spell that heals each Round starts with the same part each time.
- Salves, potions and abilities keep what they say: one part, or the whole body. Only a Spell moves on, in an Item too.

Code: `applyMovingHealing` in `src/features/active-state/health-rules.ts`. The tests are named "A healing Spell …" and "Healing over an area …".

## Full body costs double

"We can do the double rule, but then we need to make sure that full body damage is doubled as well." "Actually any full body effect." "Whole body is an effect assignment, so if it's not set then it will drastically alter the spell cost."

- **An effect for the full body costs twice its Mana.** Healing 5 costs 11 Mana for one part and 22 for the full body. Only that effect doubles, not the rest of the Spell.
- **The setting decides, not the text of the Spell.** Without it, the effect is for one part.
- Damage, Healing and Transfer Life Force have the setting: what else a Spell does isn't for one part of a body. It is in the Spell creator and in the tabletop calculator.
- **Damage for the full body reaches every part once**, as [ruling 6](owner-rulings-2026-12-31.md) says. Armor counts in the parts it covers. Backlash does the same to the caster.
- No Spell in the library had the setting when this was ruled, so no price changed.

What the owner left to us: damage that is added to a weapon's hits can't be for the full body, because a weapon hits one place. Transferring life stays with the G.O.D., who sees that it is for every part.

Code: `calculateEffectCost` in `src/features/spell-construction/engine/calculateSpell.ts`. The tests are named "… for the full body …".
