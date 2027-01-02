# Durability and extra successes (January 1, 2027)

The owner's rulings of the evening of January 1, 2027. They win over anything older. Quotes are the owner's words.

## Extra successes

"Extra successes add damage to ordinary attack rolls, including melee, bows, crossbows and firearms. There is NO weapon-based cap on extra-success damage. Burst fire retains its separate rules. Each success represents a shot landed."

- **Every single shot** adds one damage for each extra success, as a blow up close does. Before, only a called shot did.
- **Each bullet of a burst or of automatic fire** does the ammunition's damage. More successes are more bullets that hit.
- **Dexterity** is added only by a called shot, as [before](fight-rules-2027-01-01.md#called-shots).
- **In a blast** everyone it hits takes the same roll, extra successes included.

Code: `calculateFirearmBulletDamage` in `src/features/tabletop-operations/firearm-attack.ts`.

## The rule can be turned off

"i want to have a way to shut off weapon and armor deegrading as well for people who dont want to use this rule"

**Weapons and armor** in the Campaign's settings, and when a Campaign is created: "Wear out in fights, until they are repaired" (this is how a new Campaign starts) or "Never wear out". When it is off, nothing loses Durability and what was already broken works. Armor still hurts whoever strikes it with their own body; the owner confirmed that.

## What loses Durability

| | It loses |
| --- | --- |
| A weapon that lands | Whichever is more: the damage past twice the weapon's own, or the damage that was really soaked. Never both |
| Each layer of armor | What that layer absorbed itself |
| A weapon or shield that blocks or parries | Half of the damage it stopped |
| A bow or crossbow | 1 for each shot |
| Any other gun | 2 for each shot |
| An arrow or a bolt | The same as a weapon that lands |
| A bullet | Nothing. It is used up |

- The damage past twice the weapon's own counts **before** protection.
- Soaked damage counts after damage types, and includes natural and magical protection.
- Fractions round up, once, at the end.
- **A critical failure with a bow, crossbow or gun:** the G.O.D. says what the shot cost it. A fight can't end before that is decided.
- **Falls, fire and other damage** the G.O.D. enters wears the armor that took something off it.

The owner's examples:

| Weapon | Damage of the weapon | Total damage | Soaked | Dealt | It loses |
| --- | --- | --- | --- | --- | --- |
| Wooden Spoon | 1 | 6 | 0 | 6 | 4 |
| | 1 | 6 | 2 | 4 | 4 |
| | 1 | 6 | 5 | 1 | 5 |
| Longsword | 6 | 11 | 0 | 11 | 0 |
| | 6 | 11 | 5 | 6 | 5 |
| | 6 | 11 | 7 | 4 | 7 |

## Natural attacks

"Damage absorbed by armor is inflicted back upon the attacking character or creature as damage when using natural attacks."

What worn armor absorbs of a punch, kick, bite or claw hurts whoever struck, in the part they struck with. Their own armor doesn't lessen it. Attacks of Creatures that name a weapon don't count as natural.

## At 0

A piece is broken and stays with its owner. Nothing is deleted.

- **Broken armor** protects nobody until it is repaired. It may still hamper.
- **A broken weapon or shield** can't be used to attack, block or parry until it is repaired.
- **The blow that breaks a piece** counts as it was worked out, and what a broken weapon had already begun goes on.

## Each piece on its own

- Every piece has its own Durability, and keeps it between fights, Sessions and logins. The library Item only says how much it has when it is new.
- One of several equal pieces that wears becomes a copy of its own, next to the others.
- **An arrow or a bolt** lies where it was shot, with the wear it took, for anyone to pick up. Fresh ones are loaded first, then the least worn. Broken ones can't be loaded. Where gear never wears out, arrows are used up as before.
- Sheets, inventory, the printed sheet and the Shop show what is left of how much.
- The history of a fight tells the owner of a piece and the G.O.D. what it lost. Everyone sees it break.
- The same blow is never counted twice.

## Repair

Smiths and people with the right Skills restore Durability, and not during a fight. How long that takes, what it costs and how much it restores isn't decided. Until then the G.O.D. sets what a piece has left: **Durability** on the sheet, or in the fight, always with a reason.

## Not decided yet

- From when on a worn weapon gets worse, and how much.
- Time, cost and amount of repairs.
- How much slower magical gear wears.
- Whether the blow that breaks a weapon should count fully.
- Improvised use of broken weapons comes after launch.

Code: `src/features/durability/`, with the numbers in `rules.ts`, and `src/features/tabletop-battle/wear.ts`. Tests: `src/features/durability/rules.test.ts` and `tests/platform/durability.test.mts`.
