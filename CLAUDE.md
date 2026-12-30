# Serrian Tide

A custom tabletop RPG platform: Next.js App Router, React, Drizzle and PostgreSQL. It is not Dungeons & Dragons. Dice are percentile (two d10). The Game Operations Director is always written G.O.D.

## Where things are

- `src/`, `drizzle/`, `scripts/`, `ops/`: the functional site this project is built on. Its owner decisions are in `docs/upstream/AGENTS.md`.
- `src/platform/`, `src/db/platform/`, `drizzle-platform/`: everything added by this project (authority, memberships, store, community, transfers). Lives in the separate `platform` database schema with its own migration history.
- `tools/`: guarded database, transfer, server and upstream-sync commands. `tests/journeys/`: browser journeys.
- `docs/DEVELOPMENT-PROGRESS.md` and `docs/NEXT-STEPS.md` hold current status. Read them first.

## Rules

- Only ever change the databases `serrian_tide_claude` and `serrian_tide_claude_test_*`. Go through `tools/lib/database.mjs`, which checks the connected name. `serrian_tide_dev` may be read, never written.
- Do not modify the two source repositories or their working folders on this computer.
- Do not add migrations to `drizzle/`. That history belongs to the functional site and must stay mergeable. Add platform migrations instead.
- Preserve identifiers, formulas, rounding and calculation order. The original source is the authority for game rules.
- Skills, races, creatures, spells, items, equipment, inventory and character screens keep their compact layouts. Theme them. Never turn them into large cards or long single-column forms.
- Enforce permissions on the server. Never treat a hidden button as access control.
- Never invent prices, commission rates, refund or licensing terms. Keep them configurable and list them in `docs/COMMERCIAL-SYSTEMS.md`.
- The site runs on port 3200, the disposable test site on 3210.

## Checks

`npm run typecheck`, `npm run lint`, `npm run validate:unit`, `npm run test:platform`, `npm run test:journeys` (needs `npm run dev:test`), `npm run build`.
