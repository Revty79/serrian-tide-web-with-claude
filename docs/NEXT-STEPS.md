# Next steps

## Before launch

Decisions only the owner can make:

1. **Payment company.** Until one is chosen, nothing can be sold for real money.
2. **Prices, commission, refunds.** Plan prices and rules match the owner's document in the visual project. Commission and the refund window are empty. The owner's goal is that creators keep about 90% or more. See [COMMERCIAL-SYSTEMS.md](COMMERCIAL-SYSTEMS.md).
3. **When Campaign and World limits start.** One switch: Admin → Shop → Rules → Enforce membership limits.
4. **The key for email.** Lost passwords come back by email once the key from Resend is on the server. [How](SERVER.md#email-for-lost-passwords).
5. **Rules.** Whether the owner's sheet decides the mana and levels of Spells, the [details that the 50 rulings leave open](rules/owner-rulings-status-2026-12-31.md#gaps-the-rulings-leave-open), and [what the newest rulings leave open](rules/owner-rulings-2027-01-01.md#still-open).
6. **Terms, privacy policy, tax.** These need professional advice.

Work:

1. **More artwork, where the owner wants it.** [What has no picture yet](VISUAL-DESIGN.md#what-has-no-picture-yet).
2. **Finish selling anything made on the site.** Races, Creatures, Skills, Derived Abilities, Items and Worlds work. NPCs, ready-made Characters and adventures to play on the site follow. An adventure already has fixed versions to sell from. See the [Shop directions](rules/shop-directions-2026-12-30.md).
3. **Review the [handoff through 11B](HANDOFF-11B.md)**, then walk through a whole Session with real players. 11C has not been started.
4. Connect the chosen payment company and repeat the Shop tests in its test mode.
5. Install the site on its server beside the old one and try it with a copy of the real data, as the [server guide](SERVER.md) says. The whole move has been rehearsed on a throwaway server with made-up data. Before that, rehearse with a backup of the server's own database: it may be older than the one tested here. Once its data is in, go to Admin → System and use **Spell amounts**, **Allies and enemies** and **Spells that grow**, in this order, then **Bonuses and penalties**, **Venom**, **Armor layers** and **Weapon sheet**.

## How work moves here

Here, in this repository, by one developer at a time, as [AGENTS.md](../AGENTS.md) says. What the site can do is recorded in [FEATURE-PARITY.md](FEATURE-PARITY.md).

Until December 31, 2026 new features were tried on the main site first and rebuilt here. That ended with 11B. If something is ever added there again, `npm run original` lists it. It is studied and built cleanly here. The main site's files and database changes are never merged.

## Later

- Remove Admin → System → Spell amounts, Bonuses and penalties, Allies and enemies, Venom and Weapon sheet, `data/spells/`, `data/creatures/`, `data/weapons/` and their code once the real site's records are corrected.
- Remove the combat screen from before 11A. Nothing opens it any more: most of `src/features/combat-screen/` and the older combat actions in `src/app/heavens/tabletop/` and `src/app/realms/tabletop/`.
- **Freeing storage.** Artwork can be archived but not deleted, so a member's used storage never goes down. Add a safe way to delete artwork that nothing uses.
- Move `src/platform/` next to the game features in `src/features/`. It works as it is; this is only tidier.
- **Evolution of companions,** as the owner decided on January 1: Size doesn't multiply their Attributes, and a limit before the first Evolution.
- Creator payouts, invoices and plan changes in the middle of a period.
