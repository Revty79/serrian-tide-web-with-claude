# Architecture

One Next.js site and one PostgreSQL database.

## Where the code is

| Folder | Holds |
|---|---|
| `src/app/` | Pages, and the actions their forms call |
| `src/features/` | The game: Characters, Campaigns, Worlds, libraries, tabletop, combat |
| `src/platform/authority/` | Who someone is and what they may do |
| `src/platform/membership/` | Levels, room for Campaigns, Worlds and files |
| `src/platform/community/` | The Commons |
| `src/platform/store/` | The Shop, payments and creator sales |
| `src/platform/worlds/` | What exists in a World, and starting a Campaign from it |
| `src/platform/transfer/`, `system/` | Migration Center, official libraries, health |
| `src/platform/ui/` | Shared page parts |
| `src/db/` | The database, one file for each area |
| `drizzle/` | The database history |
| `tools/` | Setup, backup, update, transfer |

## Where a request goes

1. A page or server action in `src/app` reads the session.
2. `src/platform/authority/access.ts` turns it into a `Member` with roles and permissions, or refuses.
3. A service does the work in one transaction. It checks the permission again inside that transaction with `confirmPermission`, so a right taken away a moment earlier is not used.
4. Changes to accounts, access, money and settings add a line to `admin_event`.

`authority/core.ts` holds the rules that need no web request, so services and tests can use them. `authority/access.ts` adds the request. Hiding a button is only ever a convenience.

## Who can do what

**Levels.** Every account has one: Player, G.O.D., Creator or Ascendant. `src/platform/membership/level.ts` holds the one rule for it, and the highest of these counts:

- a membership in effect, paid for or given
- G.O.D. access given by hand in User Management
- the free Player plan

The Website Owner always has the highest level and no limits.

**What a level opens.** The game's checks use two roles in `user_role`. `player` opens the Realms. `god` opens the Heavens and Worlds. Anything above Player adds `god`. When the role arrived with a membership or purchase it is marked `included`, so it doesn't count as a level of its own once that ends. It stays, so nobody is locked out of what they made; the level then decides how much more they can add. Creator and Ascendant can also sell in the Shop.

**Running the site.** Separate from levels:

- **Administrators** hold every right a staff role can have.
- **Staff roles** are lists of rights the Website Owner puts together. Three come ready made: Community Moderator, Store Reviewer and Customer Support.
- **The Website Owner** is one account. Only it can manage staff and administrators, give Ascendant, set Shop rules and prices, and transfer data. Until someone holds it, administrators keep those rights.

Campaign ownership, World sharing, private notes and hidden table information have their own checks in `src/features`.

## Telling people what went wrong

Next.js hides the text of server errors in production. The game's code explains problems by throwing errors in more than 200 places, so `src/platform/messages.ts` carries that text across. On the server, an error that reads as a sentence for people offers its message through the one field Next.js does pass on. In the browser, the message is put back. Technical errors stay hidden and show a reference that matches the server log. `src/instrumentation.ts` and `src/instrumentation-client.ts` switch it on.

New code returns its messages instead of throwing them.

## The site's areas

- **The Heavens** (G.O.D.): Campaigns, Races, Skills, Creatures, Equipment, Inventory, NPCs.
- **The Realms** (Player): Characters, advancement, spells.
- **Worlds:** World building, history and the Atlas map maker. One window at a time edits a World. A Campaign takes its own copy of a World, so play never changes the original. Each World can list the Races, Creatures, items, systems and currency that exist there (`world_library`, `world_content`), and dates for them (`world_content_moment`) that are ordinary History entries. Create Campaign starts from that list; a World without a list, or no World, leaves every library open.
- **Convergence:** preparing and running Sessions, maps, dice, conversation and live combat.
- **The Commons:** Global Chat, a board with posts and replies, private messages, friends and notices, all on one screen. Global Chat can't be archived. Each Campaign's conversation stays with its Campaign. Blocks and pauses are checked inside the chat service, so no route around them exists.
- **The Shop:** real products. In-game shops are separate and trade Characters' credits. See [COMMERCIAL-SYSTEMS.md](COMMERCIAL-SYSTEMS.md).

## Running it

- `tools/` works the same on Windows and Ubuntu.
- Two build folders take turns (`.next-a`, `.next-b`). A new version is built beside the running one. `.local/current-build` says which is in use.
- `tools/lib/database.mjs` checks the name of the connected database before anything is written. It refuses every name except `serrian_tide_claude` and `serrian_tide_claude_test_…`.
- All connections use UTC.
- Uploaded files live under `storage/`, outside the database. `.env.local` can move them to another disk.

## Bringing in work from the main site

`npm run original` lists what the main site has added since the commit in `tools/original.json`, by area. Read the change there, build it here in this project's structure, test it, then run `npm run original -- done`. Nothing is merged and nothing is sent back.
