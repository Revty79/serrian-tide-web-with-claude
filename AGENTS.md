# Serrian Tide

A custom tabletop RPG platform: Next.js App Router, React, Drizzle and PostgreSQL. It is not Dungeons & Dragons. Dice are percentile (two d10). The Game Operations Director is always written G.O.D.

These are the rules for everyone who works here, person or program. `CLAUDE.md` only points to this file.

## Working together

- **This is the one shared repository:** `Revty79/serrian-tide-web-with-claude`, branch `main`. The main site (`serrian-tide-website`) was built here through 11B and is now read for comparison only. [What was brought over](docs/HANDOFF-11B.md).
- **One developer at a time in the folder.** Start only when the last one has said it is clean and free: `git status` shows nothing, and their work is pushed. Then pull. If the folder isn't clean, ask the owner. Don't stash, reset or finish someone else's work.
- **End the same way.** Everything committed and pushed, no test site or test run left going, no leftover files. Report the full commit, the results, what is unverified, and that the folder is free.
- **Commits** do one thing each. A new ruling, a database change and an update of a library each get their own.
- **Review.** Read your own whole diff before pushing. Push to `main` only when every check passes. After larger work the other developer reviews it: give them the commit, the results and what isn't proven. Findings are fixed in new commits. Pushed history is never rewritten.
- **The repository is public.** No passwords, backups, private data, personal names, or weaknesses of a site in use.

## Where things are

- `src/app/`: pages and their actions. `src/features/`: the game (Characters, Campaigns, Worlds, tabletop, combat, libraries).
- `src/platform/`: accounts, levels and staff (`authority`, `membership`), The Commons (`community`), the Shop (`store`), World lists (`worlds`), data transfer (`transfer`), and the shared page parts (`ui`).
- `src/db/`: one schema file for each area. `drizzle/`: the one database history.
- `tools/`: setup, backup, update, transfer and test databases. `tests/platform/`: services on a real database. `tests/journeys/`: real browsers. `tests/rules/`: the owner's rules as numbers.
- `serrian`, `Dockerfile`, `compose.yaml`: running it on the owner's server (`docs/SERVER.md`). `tests/server/` only runs on GitHub, because it takes over a whole server.
- `docs/DEVELOPMENT-PROGRESS.md` and `docs/NEXT-STEPS.md` hold current status. Read them first. `docs/rules/` holds the owner's rulings.

## Databases

- Only ever change `serrian_tide_claude` and `serrian_tide_claude_test_*`. Go through `tools/lib/database.mjs`, which checks the connected name. `serrian_tide_dev` may be read, never written.
- **`serrian_tide_claude` on the owner's computer is their site, with their data.** Develop and test in `serrian_tide_claude_test_*` only. The tests and `npm run dev:test` make their own. A test imports the site only after it has made its database (`openTable` refuses otherwise).
- One test run at a time: they share names.
- No real data, no deployment and no migration of a site in use unless the owner asks for that one thing.
- Change the database in `src/db/`, then run `npm run db:generate -- --name <what-changed>`. Never edit a file in `drizzle/` that is on GitHub. Don't leave tables, columns or code that nothing uses.

## Rules

- Do not modify the two source repositories or their working folders on this computer.
- Preserve identifiers, formulas, rounding and calculation order. `docs/rules/` is the authority for game rules, newest ruling first. Ask instead of guessing. A ruling gets a test that fails when it is undone.
- Skills, races, creatures, spells, items, equipment, inventory and character screens keep their compact layouts. Theme them. Never turn them into large cards or long single-column forms.
- Enforce permissions on the server. Never treat a hidden button as access control.
- An account's level (Player, G.O.D., Creator, Ascendant) comes from `src/platform/membership/level.ts` and `membershipOf`, nowhere else.
- Never invent prices, commission rates, refund or licensing terms. Keep them configurable and list them in `docs/COMMERCIAL-SYSTEMS.md`.
- The site runs on port 3200, the disposable test site on 3210. Stop only what you started.

## Checks

`npm run typecheck`, `npm run lint`, `npm run test:unit`, `npm run test:platform`, `npm run build`, `npm run test:journeys` (needs `npm run dev:test -- --production` after a build). GitHub repeats the first four on every push. In PowerShell, npm keeps options after `--` for itself: use Git Bash, or call the file `package.json` names with `node`. Record the results in `docs/TEST-RESULTS.md`.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
