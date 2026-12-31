# Serrian Tide

A custom tabletop RPG platform: Next.js App Router, React, Drizzle and PostgreSQL. It is not Dungeons & Dragons. Dice are percentile (two d10). The Game Operations Director is always written G.O.D.

This is the master version. The main site (`serrian-tide-website`) is where new features are first tried. They are studied there and built cleanly here, never merged. `npm run original` shows what is new.

## Where things are

- `src/app/`: pages and their actions. `src/features/`: the game (Characters, Campaigns, Worlds, tabletop, combat, libraries).
- `src/platform/`: accounts, levels and staff (`authority`, `membership`), The Commons (`community`), the Shop (`store`), World lists (`worlds`), data transfer (`transfer`), and the shared page parts (`ui`).
- `src/db/`: one schema file for each area. `drizzle/`: the one database history.
- `tools/`: setup, backup, update, transfer and test databases. `tests/platform/`: services on a real database. `tests/journeys/`: real browsers.
- `serrian`, `Dockerfile`, `compose.yaml`: running it on the owner's server (`docs/SERVER.md`). `tests/server/` only runs on GitHub, because it takes over a whole server.
- `docs/DEVELOPMENT-PROGRESS.md` and `docs/NEXT-STEPS.md` hold current status. Read them first. `docs/rules/` holds the owner's rulings.

## Rules

- Only ever change the databases `serrian_tide_claude` and `serrian_tide_claude_test_*`. Go through `tools/lib/database.mjs`, which checks the connected name. `serrian_tide_dev` may be read, never written.
- Do not modify the two source repositories or their working folders on this computer.
- Change the database in `src/db/`, then run `npm run db:generate -- --name <what-changed>`. Never edit a file in `drizzle/` that a real site has already used. Don't leave tables, columns or code that nothing uses.
- Preserve identifiers, formulas, rounding and calculation order. The original source and `docs/rules/` are the authority for game rules. Ask instead of guessing.
- Skills, races, creatures, spells, items, equipment, inventory and character screens keep their compact layouts. Theme them. Never turn them into large cards or long single-column forms.
- Enforce permissions on the server. Never treat a hidden button as access control.
- An account's level (Player, G.O.D., Creator, Ascendant) comes from `src/platform/membership/level.ts` and `membershipOf`, nowhere else.
- Never invent prices, commission rates, refund or licensing terms. Keep them configurable and list them in `docs/COMMERCIAL-SYSTEMS.md`.
- The site runs on port 3200, the disposable test site on 3210.

## Checks

`npm run typecheck`, `npm run lint`, `npm run test:unit`, `npm run test:platform`, `npm run test:journeys` (needs `npm run dev:test`), `npm run build`.
