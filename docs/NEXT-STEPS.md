# Next steps

## Before launch

Decisions only the owner can make:

1. **Payment company.** Until one is chosen, nothing can be sold for real money.
2. **Prices, commission, refunds.** Plan prices and rules match the owner's document in the visual project. Commission and the refund window are empty. The owner's goal is that creators keep about 90% or more. See [COMMERCIAL-SYSTEMS.md](COMMERCIAL-SYSTEMS.md).
3. **When Campaign and World limits start.** One switch: Admin → Shop → Rules → Enforce membership limits.
4. **Where the site runs.** It needs Node.js 24, PostgreSQL 18, HTTPS and a place for backups. Setup is in the [README](../README.md).
5. **A lost password.** Add email, or a staff tool that gives someone a new recovery code.
6. **Five later Skills** that aren't on the official list. Admin → System has the checkbox.
7. **Terms, privacy policy, tax.** These need professional advice.

Work:

1. **Sell anything made on the site.** Follow the [Shop directions](rules/shop-directions-2026-12-30.md). First Races, Creatures, Skills, Derived Abilities and Items, alone or chosen together. Give a buyer access where each library already decides who sees a record (`src/features/catalog-visibility/`), and let a sold World bring its own records. Adventures follow once the tabletop is settled.
2. Bring over what the main site finishes on the tabletop, then walk through a whole Session with real players.
3. Connect the chosen payment company and repeat the Shop tests in its test mode.
4. Install the site on its server, restore a backup there, and try an update.
5. Copy the original's `storage` folder (Migration Center → Uploaded artwork and map files).

## How work moves here

New features are tried on the main site first. `npm run original` lists what is new there. Each one is studied, built cleanly here, tested, and recorded in [FEATURE-PARITY.md](FEATURE-PARITY.md). Then `tools/original.json` gets the new version. The main site's files and database changes are never merged.

## Later

- **Freeing storage.** Artwork can be archived but not deleted, so a member's used storage never goes down. Add a safe way to delete artwork that nothing uses.
- Move `src/platform/` next to the game features in `src/features/`. It works as it is; this is only tidier.
- Creator payouts, invoices and plan changes in the middle of a period.
