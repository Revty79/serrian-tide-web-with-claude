# What a live fight could not do yet

On January 1, 2027 seven things in a live fight still went by hand. The owner: "lets get them all fixed", and "its ok if larry uses his own judgement on anything that is covered by a mechanic or a similar mechanic". Healing Spells came with them ([their rules](fight-rules-2027-01-01.md#healing-spells)).

Under **Judgement** stands what the owner didn't say and the site decided by a rule it already had. The owner can change each of these.

Each has a test in `tests/platform/fight-rules.test.mts`, `fight-actions.test.mts` or `one-for-many.test.mts`.

## Real dice, and a roll that has to be put right

- **I throw my own dice** stands beside everything a player rolls for in a fight: an attack, a Dodge, Block or Parry, Combat Casting, breaking out of a grapple, and a second roll for Quintessence. They type in what the dice said. 00 is 100.
- It follows the setting the Session already has for checks, for everyone or for one player: accept, confirm first, or always roll on the site. Where the G.O.D. confirms, nothing of it counts until then, and the automatic helper waits too.
- **The G.O.D. can correct any roll that doesn't count yet**, a Creature's as well, with a reason. The first number stays in the record. Once the action has been resolved, its roll stands.

Judgement:

- The G.O.D. may always type in their own dice. The setting is for players.
- The site throws for two who dodge to the same square, and for the one who holds someone in a grapple. Nobody chooses an action there.
- Where the G.O.D. confirms, breaking out of a grapple is thrown by the site, because it is decided at once.

Code: `src/features/tabletop-battle/dice.ts` and `src/features/tabletop-multiplayer/dice.ts`.

## A fall, a fire, and Health given back

- Under **Manage participant**, for everyone in the fight, Creatures too: **Hurt by a fall, a fire or the like**, and **Give Health back**. Both show what the person has left in each part. For a Creature of this fight that is the only place to read it.
- **Hurt:** what happens, how much, which kind of damage, and where: one place, or every part of the body. Armor, natural protection, resistances and immunities count as they do against an attack. Take the tick off and the whole amount gets through.
- Whoever has nothing left falls, loses the limb or dies, as after an attack. An NPC who dies this way can be rewarded.
- **Give Health back:** all of it, or an amount for every injured part, for one part, or for the part that needs it most with the rest moving on. This works while the fight is paused. It brings nobody back from the dead.

Judgement:

- The G.O.D. enters the damage. No rule says how much a fall or a fire does.
- Armor that covers only some of a part doesn't decide for the whole part, as in [ruling 37](owner-rulings-2026-12-31.md). The G.O.D. enters what gets through there.
- Someone who is in a fight can't be archived until it has ended.

Code: `src/features/tabletop-battle/wounds.ts` and `wounds-form.tsx`.

## Doors, things on the ground, handing over, trading and another Form

- **Other actions** stands beside Weapons, items & powers. It lists what someone can reach now: open, close, lock or unlock, switch on or off, use, search or read an object, take something, put something into a chest, drop something, hand something to whoever is beside them, buy from or sell to an open merchant, and change Form.
- An equipment action costs the Initiative the Item names. "If no Initiative Cost is defined for an unusual equipment action, the G.O.D. decides" ([runtime contract](initiative-runtime-contract.md), section 36). So the player picks, and the G.O.D. allows it with a cost, or declines with a reason. The G.O.D. sees what they last said for the same thing. Then it is one of the player's actions like any other.
- It happens when its Initiative is spent. Everything is checked again at that moment. If the chest has been closed or the other one has walked off, it doesn't happen, and the Initiative stays spent.
- **A Form** costs the Initiative it names, without asking. What the site keeps no count of is for the G.O.D. to confirm: all 15 Race Forms take Shift Reserve.
- The G.O.D. does the same for everyone they play. A Creature can use objects, but it takes and carries nothing.

Judgement:

- What costs nothing is done at once, and it is still that person's turn, like handling gear for free.
- Two who reach for the same thing at the same moment roll for it, like two who want the same square. The same number is rolled again.
- What is in hand can be dropped or handed over. What is worn can't.
- A gun that was loaded, and a pack with its contents, can be dropped. Only its owner picks it up again.
- A change of Form isn't held back by a blow on its way. Whoever changes moves the new way at once, and the Initiative that goes with it begins next Round, like changing between walking and flying.
- What a Form lets fall lies on that square for anyone to pick up.
- Animals and services aren't sold during a fight.

Code: `src/features/tabletop-battle/deeds.ts` and `deeds-form.tsx`, with the same rules for objects as outside a fight (`src/features/tabletop-interaction/commands.ts`).

## One attack that hits several people

- **Hit several people with it** stands under the target of a swing, a thrown weapon, or a Creature's or Race's own attack. A player ticks who else they want to hit and asks. The G.O.D. agrees, changes who it is, or says no. For everyone the G.O.D. plays, they simply tick them.
- **What fills an area** is an attack written as an area, or a launcher's round. There only the G.O.D. says who else it hits, and is shown what the round or the attack says about its area. On a map each name shows how far that person stands from the target. It can hit the attacker too.
- One roll counts for all of them. Each of them defends only themselves, with a Dodge, a Block or a Parry. Each has their own place that is hit, their own armor and their own damage.
- Launchers can now be used in a live fight. They load, aim and fire like a gun.

Judgement:

- A launcher's own text says "manual target selection" and that its blast needs the G.O.D. So the site never works out by itself who is in it.
- The roll gives the same place for everyone, each in their own body. Nobody can aim at one part of the body with an attack that hits several.
- On a map everyone hit by a melee attack must be within its reach.
- A gun, a bow or a crossbow hits one target. Only a launcher's single shots make a blast.
- A roll that misses hits nobody. Whoever has left by then isn't hit.
- Nobody steps in or Tackles against such an attack.
- A player isn't told whom the G.O.D. added if their Character doesn't know that person is there.
- What a power on a launcher does when it hits is for its target only.
- A round without damage, like smoke or a signal, is still for the G.O.D. to describe.

Code: `candidate` in `src/features/tabletop-battle/source.ts`, `range.ts`, and `otherTargetIds` in `src/features/tabletop-operations/firearm-attack-service.ts`.
