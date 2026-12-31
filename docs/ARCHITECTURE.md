# Architecture

One Next.js site and one PostgreSQL database. The code has two layers, kept apart so the original site can keep moving.

## The two layers

| | The original site | This project |
|---|---|---|
| Code | `src/`, `scripts/`, `ops/` | `src/platform/`, `tools/`, `src/app/shop`, `src/app/profile/membership`, `src/app/commons/people` and the added Admin pages |
| Database schema | `public` | `platform` |
| Migrations | `drizzle/` (196, never edited here) | `drizzle-platform/` |
| Migration ledger | `drizzle.__drizzle_migrations` | `drizzle.__platform_migrations` |
| Decisions | [docs/upstream/AGENTS.md](upstream/AGENTS.md) | [CLAUDE.md](../CLAUDE.md) and these documents |

Game rules, formulas, rounding and their order all live in the first layer and are unchanged. The second layer adds accounts and staff, memberships, the Shop, community tools and moving data.

The `vendor/functional` branch holds an exact copy of the original at each import. `main` starts from it. Everything this project changed is therefore visible with `git diff vendor/functional main`.

## Where a request goes

1. A page or server action in `src/app` reads the session.
2. `src/platform/authority/access.ts` turns it into a `Member` with roles and permissions, or refuses.
3. A service does the work in one transaction. It checks the permission again inside that transaction with `confirmPermission`, so a right taken away a moment earlier is not used.
4. Changes to accounts, access, money and settings add a line to `platform.admin_event`.

`authority/core.ts` holds the rules that need no web request, so services and tests can use them. `authority/access.ts` adds the request. Hiding a button is only ever a convenience.

## Telling people what went wrong

Next.js hides the text of server errors in production. The original relies on that text in more than 200 places, so `src/platform/messages.ts` carries it across. On the server, an error that reads as a sentence for people offers its message through the one field Next.js does pass on. In the browser, the message is put back. Technical errors stay hidden and show a reference that matches the server log. `src/instrumentation.ts` and `src/instrumentation-client.ts` switch it on.

New code in `src/platform` returns its messages instead of throwing them.

## Who can do what

- **Player** and **G.O.D.** are the original site's roles. They open the Realms and the Heavens.
- **Administrator** is the original's third role. Administrators hold every right a staff role can have.
- **Staff roles** are lists of rights the Website Owner puts together. Three come ready made: Community Moderator, Store Reviewer and Customer Support.
- **Website Owner** is one account. Only it can manage staff and administrators, set Shop rules and prices, and transfer data. Until someone holds it, administrators keep those rights, as on the original site.

Campaign ownership, World sharing, private notes and hidden table information keep the original's checks.

## The game itself

- **The Heavens** (G.O.D.): Campaigns, Races, Skills, Creatures, Equipment, Inventory, NPCs.
- **The Realms** (Player): Characters, advancement, spells.
- **Worlds**: World building, history and the Atlas map maker. One window at a time edits a World. A Campaign takes its own copy of a World, so play never changes the original. Each World can list the Races, Creatures, items, systems and currency that exist there (`platform.world_library`, `world_content`), and dates for them (`world_content_moment`) that are ordinary History entries. Create Campaign starts from that list through `src/platform/worlds/`; a World without a list, or no World, leaves every library open.
- **Convergence**: preparing and running Sessions, maps, dice, conversation and live combat.
- **The Commons**: chat rooms, private messages, friends, blocking and reports. Blocks and pauses are checked inside the original chat service, so no route around them exists.

The original retired its first combat screens. The rebuilt tabletop replaces them, and combat runs inside Convergence. See [the tabletop status](architecture/tabletop-rebuild/STATUS.md).

## Buying and owning

Shop goods and in-game shops never mix. In-game shops trade Characters' credits and belong to the original layer. The Shop sells real products and belongs to this one. See [COMMERCIAL-SYSTEMS.md](COMMERCIAL-SYSTEMS.md).

## Running it

`tools/` works the same on Windows and Ubuntu.

- Two build folders take turns (`.next-a`, `.next-b`). A new version is built beside the running one. One small file says which is in use.
- `tools/lib/database.mjs` checks the name of the connected database before anything is written. It refuses every name except `serrian_tide_claude` and `serrian_tide_claude_test_…`.
- All connections use UTC.
- Uploaded files live in four folders under `storage/`, outside the database. `.env.local` can move them to another disk.

## Bringing in later work from the original

```
npm run upstream            what has changed, and which files both projects touched
npm run upstream -- take    bring it in on a new branch
```

This adds a new exact copy to `vendor/functional` and merges it into a branch named after the commit. Git reports real conflicts only where both projects changed the same lines. Nothing reaches `main` until you merge that branch. The command also warns when the original has changed a migration that was already released.

Files both layers touch are few on purpose. The most likely conflicts are `src/app/globals.css`, page headers, and `src/features/chat`.
