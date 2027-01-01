# Handoff through 11B

For whoever works in this repository next. It says what was brought over from the main site, what proves it, and what is not proven. Work stopped before 11C.

| | |
|---|---|
| Brought over from | serrian-tide-website `6009dede10ddcbf97691e7e8b15ede7942717232`, compared with `d3e779e4` |
| Built on | this repository's `c54aa24` |
| Tested revision | `8ffc8d060ac61914d95156c39f708da34638fffd` |
| After it | Two commits. One corrects the restore command in messages and on two pages. The other changes only documents, `CLAUDE.md`, `AGENTS.md` and `tools/original.json` |
| Data used | Made up, with unusual values, in disposable databases. No real data was imported, nothing was deployed, and no site in use was changed |

The main site's files and database history were not copied. Its work was read, rebuilt here, and its own corrections were kept out of the way of the ones here.

## What was added

### 11A: adventures

In Convergence, a G.O.D. prepares an adventure once and uses it in any Campaign of theirs. **Prepare → Adventures**.

| Part | Where |
|---|---|
| Library, versions, archive | `src/features/tabletop-adventure/service.ts` |
| Copying from Prep, one entry at a time | `sources.ts` |
| The review, and preparing a Session | `install.ts` |
| The plan's shape and its checks | `model.ts` |
| Screens | `adventures.tsx`, `editor.tsx`, `outline.tsx` |
| Tables | `src/db/tabletop-adventure-schema.ts`, `drizzle/0005_adventures.sql` |

Different from the main site: pictures are kept once beside the versions, in `tabletop_adventure_picture`, not inside every version. A saved version can't be changed, and the database enforces it.

### 11B: assisted exploration

| Part | Where |
|---|---|
| Automatic, Assisted and Manual: Campaign, Session, and one object | `tabletop-interaction/model.ts`, `tabletop-environment/hazard-policy.ts` |
| Entering a trap | `tabletop-environment/danger.ts` |
| Waiting for the G.O.D., and sensing danger first | `tabletop-environment/adjudication.ts` |
| What the G.O.D. decides, and its panel | `tabletop-interaction/commands.ts`, `decisions.tsx` |
| Searching | `tabletop-environment/detection.ts`, `tabletop-interaction/search.tsx` |
| Pauses for the table, a Scene or one Character | `tabletop-multiplayer/holds.ts` |
| Every step, on the map and in a fight | `tabletop-map/binding.ts`, `tabletop-battle/path-service.ts` |

**Assisted is the default.** A Campaign that used traps before this update now waits for the G.O.D. at each one, until they choose Automatic.

The records have the same shape as on the main site, so a Session that is under way there can be brought over.

### Also taken over

- Ruling 15: free hands are counted. Ruling 33: a trap reaches everyone in its area when someone walks in. Rulings 36 and 37: two pieces on one named layer are refused.
- Next.js 16.5.3 and Better Auth 1.7.32. `npm audit` reports nothing.

The owner's ruling on Evolutions is in [its own commit and document](rules/owner-rulings-added-2026-12-31.md).

## Ruling 33: who a trap reaches

All in `tests/platform/exploration.test.mts`, which plays on a real database and reads every player's view after every order.

| Case | What happens |
|---|---|
| Automatic, outside a fight, two players' Characters and an NPC in the area, one walks in | Each of the three is hit once |
| The same Character leaves and comes back | A single-use trap stays quiet. A repeating one goes off again |
| Automatic, and the trap stops movement | They stop on the square. The damage is done once, and releasing them doesn't repeat it |
| The G.O.D. sets it off, in all three modes | Everyone in the area, once each |
| Assisted, a player's Character walks in | They stop. Nobody is hurt, nobody else sees anything, and only the G.O.D. is told. It happens when the G.O.D. decides, once, also after a double click or a second try |
| Assisted, an NPC walks in | The same |
| Two in one trap at the same moment | It goes off once |
| In a fight, a Creature walks in, Automatic | Everyone in the area is hit once, the Creature too |
| In a fight, a Creature walks in, Assisted | It waits for the G.O.D. |
| Manual | Nothing until the G.O.D. says so |

One browser test with three people repeats the Assisted case by clicking: place a pressure plate, walk onto it, reload the page, decide, walk on. It also pauses and resumes one Character.

## Bringing in records of the main site

`tests/platform/from-original.test.mts` builds a copy of the main site, backs it up, brings it in through the Migration Center's own code, and compares every value. The values are unusual on purpose: a Fate roll of 9 that gave 4, a layer with a name of 51 characters, a third playthrough, a count of 23 bells.

It was also run once against a database built from all 198 of the main site's own updates at `6009dede`. The result was the same.

| What | Main site | Here | Kept |
|---|---|---|---|
| Adventures, versions, prepared Sessions | `tabletop_adventure`, `_revision`, `_instance` | The same | Everything. Pictures move out of the versions |
| How a Campaign rolls Fate Points | `campaign_fate_policy` | `campaign.fate_point_share`, `fate_point_rounding` | Yes, when the Campaign rolls for them |
| The number rolled | `character_fate_roll.face` | `campaign_character_profile.fate_roll` | Yes, and the points stay as they were |
| Armor layer | `item_armor_layer` | `armor_profiles.armor_layer` | Yes, when the Item is armor |
| Traps, holds, searches, marks, settings | `tabletop_map_state` | The same | Everything |
| Pauses | `tabletop_live_decision` | The same | Everything |

**Not kept, and named in the report before anything is copied:** when a Fate roll was made, and the choice it was made under if the Campaign has changed it since. A choice of a Campaign that doesn't roll, and a layer on an Item that isn't armor, have no place here either.

After the move, play went on from where it stopped: the same Character was still held, the same decision was open, the pause was still there, and each could be finished.

## Backup and restore

In the same test, this site with those records is backed up with `pg_dump` and restored into a new database. The checksum of every table is the same, except for sign-ins, which are never kept. The `transfer` tests undo a whole import and check every link between tables.

## The protected corrections

| What | Now |
|---|---|
| The [fourteen corrections](rules/for-the-main-site-2026-12-31.md) of the rules check | All in place, each with its test |
| Amounts of 81 Spells, and the 5 after them | In place. An administrator applies them with one button |
| The [50 rulings](rules/owner-rulings-status-2026-12-31.md) | In place. Where the two sites differed, the [comparison](rules/compared-with-the-main-site-2026-12-31.md) says what was decided |

The main site has corrected numbers 1, 2, 3, 5 and 12 itself. Its versions were not taken over.

## Results

On December 31, 2026, on Windows 11, with Node.js 24 and PostgreSQL 18, at the tested revision.

| Check | Result |
|---|---|
| Types, code style | No errors, no warnings |
| Game rules and screens | 2,359 of 2,359 in the repeat, with the corrected messages. In the first run 2 login tests stopped at their 30-second limit while the computer was busy. Alone they take 2 seconds |
| Services on a real database | 184 of 184 |
| Production build | Succeeds |
| Browser journeys on the built site | 8 of 8: account, admin, community, play, store, worlds, tour, transfer |

[What each check covers](TEST-RESULTS.md). GitHub repeats all but the journeys on every push, and replaces a made-up old site on a throwaway server.

## Not verified

- **UNVERIFIED: real data.** Only made-up records were brought in. The main site's newest version has not been brought in with its real records.
- **UNVERIFIED: the server.** Its database, its version and its backup were not looked at, and no Evolutions there were counted. A rehearsal with a copy of the server's own backup has to come first.
- **UNVERIFIED: a real group.** At most four people at once, all of them tests. No phone or tablet in someone's hand, no Firefox or Safari.
- Uploaded files aren't part of a database backup. Copy the `storage` folder too.

## Known gaps

- The starter weapons in the official library have no Initiative cost and no Skill, here and on the main site. They can't be used in a fight until the G.O.D. fills those in.
- Armor pieces add up only when each one names its layer. None of the 40 armor Items does yet.
- The setting a G.O.D. makes the Campaign's default is kept with the Session it was chosen in, as on the main site. Deleting that Session forgets it.
- Boundaries, puzzles and reactions only tell the G.O.D. They don't start a fight or move the story by themselves. That is the same on the main site.
- The [details the rulings leave open](rules/owner-rulings-status-2026-12-31.md#gaps-the-rulings-leave-open), and the open question about Creatures changed by hand under [Evolution](rules/owner-rulings-added-2026-12-31.md#still-open).

## Before anyone plays on an updated copy

1. Back up.
2. `npm install`, then `npm run db:migrate`. Two updates are new since December 31's first version: `0004_owner-rulings` and `0005_adventures`. Both only add.
3. Finish open fights and decisions first. An older version of the site doesn't know the new holds.
