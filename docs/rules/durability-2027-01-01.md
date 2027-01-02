# Durability and extra successes (January 1, 2027)

The owner's rulings of the evening of January 1, 2027. They win over anything older. Quotes are the owner's words.

## Extra successes

"Extra successes add damage to ordinary attack rolls, including melee, bows, crossbows and firearms. There is NO weapon-based cap on extra-success damage. Burst fire retains its separate rules. Each success represents a shot landed."

- **Every single shot** adds one damage for each extra success, as a blow up close does. Before, only a called shot did.
- **Each bullet of a burst or of automatic fire** does the ammunition's damage. More successes are more bullets that hit.
- **Dexterity** is added only by a called shot, as [before](fight-rules-2027-01-01.md#called-shots).
- **In a blast** everyone it hits takes the same roll, extra successes included.

Code: `calculateFirearmBulletDamage` in `src/features/tabletop-operations/firearm-attack.ts`.
