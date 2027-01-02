# Test results

Run on January 2, 2027, on Windows 11 with Node.js 24, PostgreSQL 18, Next.js 16.5.3 and Better Auth 1.7.32. All data was made up, except where a copy of the real database is named.

| Check | Command | Result |
|---|---|---|
| Types | `npm run typecheck` | No errors |
| Code style | `npm run lint` | No warnings |
| Game rules and screens | `npm run test:unit` | 2,458 of 2,458 |
| Services on a real database | `npm run test:platform` | 350 of 350 |
| Browser journeys, on the built site | `npm run test:journeys` | 8 of 8 |
| Production build | `npm run build` | Succeeds |
| Replacing the old site on a server | GitHub, **Server** | Passes |

## Browser journeys

| Journey | What people do in it |
|---|---|
| account | Change a name, picture, motion and password. Other devices are signed out. Forget the password, get a link by email from a stand-in for the mail company, and use it once |
| admin | Claim ownership, set all four levels, staff roles, suspend, history. Someone who can't get into their email gets a link from an administrator, which works once. A G.O.D. makes a Skill that can dodge, and an administrator looks one up, adds it and removes it. The administrator also sets armor layers, who Spells reach, which Spells grow, and their bonuses and penalties |
| community | Four people: Global Chat, the board with its six topics, replies, friends, private messages, notices, privacy, search, mute, report, block, pause, new topic, archive. Six screen widths from 360 to 1920 |
| play | Write a World, draw a map, start a Campaign, invite two players, build Characters, stop where the points and the Race's maximum end, roll Fate Points once, see one look like their Race from the start and dress them, a private percentile check, a fight, walk on the map, walk into a pressure plate that waits for the G.O.D., pause and resume one Character, favorite tools, a sheet in a second window, sheet sharing, a prepared group of Creatures, a penalty the G.O.D. gives in a fight and takes off again, a called shot, a Dodge with a step, a second roll, an NPC who gives up, a Spell that waits for its moment, a life brought back, a failed Spell that strikes back, a fight set aside for another Scene, real dice, bare hands against a bite, a rest, loot handed out and passed on, a Spell changed and another made up with the Spell calculator that rolls its Sphere, hit points given for Mana that only time heals, a Spell that takes its caster's hit points because the Mana is gone and that only the G.O.D. can stop, someone left out of an area, close the Session, then learn Spheres with Experience up to what Intelligence allows, in two windows at once |
| store | Bundle two Races and a file, delete a mistaken product, sell, buy with test payments, download, find the bought Races in the library, refund, subscribe, renew |
| worlds | List what exists in a World with dates, then start Campaigns with and without a World |
| tour | 58 pages on a computer and a phone: each opens, has a heading, shows no errors and never scrolls sideways |
| transfer | Check a copy, choose records, undo, copy everything, sign in with the original password, undo |

## Replacing the old site

GitHub starts a throwaway Ubuntu server with a made-up old site on it: its container on port 3003, its own database and an uploaded picture. The test then does what [SERVER.md](SERVER.md) says, with a real browser where a person would use one:

1. Install beside the old site, register, become the owner.
2. Collect the old data and copy everything in the Migration Center. Sign in with the old password.
3. Go live on the old site's port, visited over HTTPS as through a tunnel. Bring in what was added since.
4. Go back to the old site, then live again.
5. Back up, damage a record, restore.
6. Update to a good version, to one that damages the database and doesn't start, and to one that can't be built. The last two leave the site as it was.
7. Restart Docker. The new site comes back by itself and the old one stays off.

## Adventures and assisted exploration

What was brought over through 11B, what each test proves, and how records of the main site arrive: [handoff through 11B](HANDOFF-11B.md).

## The real database

A backup of the original's development database (195 changes, 24,340 records) was imported into a fresh copy of this site from GitHub, in a browser: the check took about 35 seconds and the copy 40. All 10 passwords, 5 Campaigns, 23 Characters and 2 Worlds arrived. Then 140 pages were opened with that data, on a computer and a phone, without a fault. The same import, update, backup, restore and undo were repeated with an ordinary database login, like one made in pgAdmin.

The change to one database history was rehearsed on a copy of the real database: 48,374 records moved, and a separate comparison of every record found no differences.

## Not tested

- A real payment company.
- Email through the real Resend, because only the owner has the key. Everything up to there is tested with a stand-in. Admin has a button for a test email.
- The real server, its tunnel, and a backup of the server's own database, which may be older than the one tested.
- Many people at once. The largest test has four.
- Firefox and Safari. Journeys use Chrome or Edge.
- A full evening of play with real people.
- The new artwork was looked at in a browser on the Races, forms, Creatures, Items and Character screens, the sheet, the printed sheet and the map. Nobody looked at the page of an NPC that is a Creature, at people placed in a Scene, or at the artwork pages in Admin.
- Pages marked "Working" in [FEATURE-PARITY.md](FEATURE-PARITY.md) were opened and passed the original's own unit tests, but nobody walked through every control.
