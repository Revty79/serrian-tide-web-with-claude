# What the site does, compared with the original

"Original" is [serrian-tide-website](https://github.com/Revty79/serrian-tide-website) at `6009dede` (December 31, 2026). "Visual" is [Serrian-tide-web-final](https://github.com/Revty79/Serrian-tide-web-final). Paths are the same in the original unless a row says otherwise. Tables are in the schema files of `src/db/`.

| Status | Meaning |
|---|---|
| Verified | Used in a real browser by a journey, or tested as a service on a real database |
| Working | Here with its original unit tests, and its page opens without faults. Nobody has walked through all of it here |
| Replaced | Something else does this now. The note says what |
| Not built | Missing here and in the original |

## Playing

| Feature | Where | Tables | Status | Notes |
|---|---|---|---|---|
| Register, sign in, sign out | `src/app/login`, `register`, `src/lib/auth.ts` | auth | Verified | Passwords from the original keep working |
| Password recovery with saved codes | `src/app/forgot-password`, `src/features/authorization` | password-recovery | Working | Also by email, and with a link from an administrator. See the [server guide](SERVER.md#email-for-lost-passwords) |
| Choose a path | `src/app/access` | authorization | Verified | Visual's illustrated cards |
| Build and complete a Character | `src/app/realms`, `src/features/characters` | realm | Verified | Same calculations and limits. New: **Roll 1d10** for Fate Points, once |
| Random and guided Characters | `.../random/guided` | realm | Working | |
| Advancement, Magic, Spellbook | `.../advance`, `magic`, `spellbook`, `src/features/spell-construction` | realm, skill | Working | Casting outside a fight rolls and is verified. Spells can have parts for allies and parts for enemies, and a part can give several bonuses at once |
| Inventory, containers, magazines | `src/features/items` | item, container, magazine | Working | New: armor layers, verified in a fight, and one list for all armor |
| Forms, evolutions, companions | `src/features/forms`, `evolutions` | form, evolution, companion | Working | Evolutions are verified. A Race's raises only the maximum of an Attribute, and so does a companion's. [Ruling](rules/owner-rulings-added-2026-12-31.md#32-evolution) |
| Appearances and sprites | `src/features/appearances` | sprite-appearance, wardrobe, looks, play journey | Verified | New: a man and a woman of every Race, a screen for hair and clothes, equipped gear that shows by itself, and a figure on the character sheet and on paper. [How it works](VISUAL-DESIGN.md#artwork-that-comes-with-the-site) |
| Live table as a player | `src/app/convergence/play` | tabletop | Verified | Private checks, turns, reload during a fight, favorite tools |
| Walking on a map | `src/features/tabletop-map` | tabletop | Verified | Characters walk as their own figures, on every screen at once. They can search, mark and sense danger, and wait when the G.O.D. has to decide |
| Sharing a Character sheet | `src/features/tabletop-multiplayer` | tabletop | Verified | Private until the G.O.D. allows sharing and the player chooses who sees what |
| Campaign chat | `src/app/convergence/communication` | chat | Working | Stays in its Campaign |

## Running a game

| Feature | Where | Tables | Status | Notes |
|---|---|---|---|---|
| Create a Campaign | `src/app/heavens/campaigns/new`, `src/platform/worlds` | campaign, world-library | Verified | New: choose the World first. A Campaign without a World works as before |
| Campaign Settings, invitations, giving Characters | `src/app/heavens/campaigns` | campaign | Verified | |
| Races, Skills, Creatures, Equipment, Inventory, Derived Abilities | `src/app/heavens/*` | race, skill, creature, item, derived-ability | Working | Compact layouts kept |
| NPCs and Creature individuals | `src/app/heavens/npcs` | creature, realm | Working | |
| Towns and in-game shops | `src/app/heavens/towns`, `shops` | town, shop | Working | In-game money only |
| Prepare and run a Session | `src/app/convergence/god`, `src/features/tabletop-*` | tabletop | Verified | |
| Adventures: private plans with versions, a Session prepared from one | `src/features/tabletop-adventure` | tabletop-adventure | Verified | The original's 11A. The screens were opened, and the services are tested |
| Traps, chests and doors: Automatic, Assisted or Manual | `src/features/tabletop-environment`, `tabletop-interaction` | tabletop | Verified | The original's 11B. Assisted is the normal setting |
| Pausing the table, a Scene or one Character | `src/features/tabletop-multiplayer/holds.ts` | tabletop | Verified | |
| Percentile checks, Initiative, combat | `src/features/tabletop-operations`, `tabletop-battle` | tabletop-operations | Verified | Whole fights, groups of Creatures, close. All [50 rulings](rules/owner-rulings-status-2026-12-31.md) of December 31: areas aimed on the map, poison, casting while defending, dragging, who sees a roll. [What isn't built yet](rules/rules-check-2026-12-31.md) |
| Bonuses, penalties and conditions in a fight: from Spells, or given by the G.O.D. | `src/features/active-state/roll-modifiers.ts`, `src/features/tabletop-battle/lasting.ts` | realm, tabletop-operations | Verified | New. The original wrote them down and counted only Initiative, Soak and weapon damage. [Ruling](rules/owner-rulings-added-2026-12-31.md#bonuses-and-penalties-in-a-fight) |
| The Spell calculator at the table: change a known Spell for one casting, or make one up | `src/features/tabletop-spells`, `src/features/spell-construction/at-the-table.ts` | realm | Verified | New. For players and the G.O.D. [Ruling](rules/owner-rulings-added-2026-12-31.md#the-spell-calculator-at-the-table) |
| Session shop visits, awards, history | `src/features/tabletop-operations` | tabletop-shop-visit, tabletop-closeout-award | Working | |

## Worlds

| Feature | Where | Tables | Status | Notes |
|---|---|---|---|---|
| Worlds, History, timelines, calendars | `src/app/worlds`, `src/features/worlds` | world, world-timeline, world-calendar | Verified | |
| What exists in a World, with dates | `src/platform/worlds` | world-library | Verified | New |
| Peoples, lore, story, settlements | `src/features/worlds` | world-peoples, world-story, world-town | Working | |
| Atlas: pixel maps | `src/app/worlds/[worldId]/atlas`, `src/features/map-rendering` | world-pixel-map | Verified | Drawing, saving and reloading |
| Older Atlas builders | Original: `src/features/worlds/atlas-*` | | Replaced | Pixel maps. Nothing opened them any more |
| Collaborators and invitations | `src/features/worlds` | world-collaboration | Working | |
| Official Worlds and personal copies | `src/features/worlds/world-canon-*` | world | Verified | Secret notes and archived places stay behind |
| A Campaign's own copy of a World | `src/platform/worlds/start-service.ts` | world-continuity | Verified | Play never changes the World |

## Community

| Feature | Where | Tables | Status | Notes |
|---|---|---|---|---|
| Global Chat | `src/app/commons`, `src/app/chat`, `src/platform/community` | chat | Verified | Always there. The original's Crossroads room |
| Board: posts and replies | same | chat, community | Verified | Visual's idea, built here |
| Private messages, friends, notices, privacy, online status | same | chat, community | Verified | New |
| Reports, pauses, blocks | `src/app/admin/community` | community | Verified | New |
| Profile, picture, less motion | `src/app/profile` | community | Verified | New |

## Running the site

| Feature | Where | Tables | Status | Notes |
|---|---|---|---|---|
| Accounts and access | `src/app/admin/users` | authorization | Verified | |
| Levels: Player, G.O.D., Creator, Ascendant | `src/platform/membership` | membership | Verified | From Visual's accounts document. [Rules](COMMERCIAL-SYSTEMS.md#levels) |
| Website Owner and staff roles | `src/app/admin/staff`, `src/platform/authority` | administration | Verified | New |
| Shop, Creator Workshop, orders, refunds | `src/app/shop`, `src/platform/store` | store | Verified | New. Test payments only |
| Correct imported Spells from the owner's text, let them grow with the caster, and make their bonuses count | `src/platform/system/spell-amounts.ts`, `src/app/admin/system` | spell-amounts | Working | New. Shows every Spell before and after; one button, after a backup |
| Which Spell parts reach allies or enemies, which Skills count for Dodge besides Evasion, what the Rattlesnake's venom does | `src/platform/system`, `src/app/admin/system` | skill, tabletop-operations, venoms | Verified | New. Each shows the list first; one button |
| Appearance and artwork library | `src/app/admin/appearance`, `artwork` | appearance, artwork-library | Working | |
| Pictures of Items, Creatures, Races and forms that come with the site, and figures of them on the battle map | `public/art`, `src/features/appearances/site-art.ts` | artwork, site-art, play journey | Verified | New. [How it works](VISUAL-DESIGN.md#artwork-that-comes-with-the-site) |
| Migration Center | `src/app/admin/transfer`, `tools/transfer.mjs` | transfer | Verified | New. Reads the original, never changes it |
| Setup, backup, restore, update | `tools/` | | Working | Replaces the original's Ubuntu installer |
| Docker and server publishing files | Original: `Dockerfile`, `ops/` | `serrian`, `Dockerfile`, `compose.yaml` | Replaced | One script installs, updates, backs up and replaces the old site. See [SERVER.md](SERVER.md) |
| Selling Races, Creatures, Skills, Derived Abilities and Items | `src/platform/store/creations.ts` | creations, store | Verified | New. [How it works](rules/shop-directions-2026-12-30.md) |
| Real payments, creator payouts, tax | | | Not built | [Decisions needed](COMMERCIAL-SYSTEMS.md) |

## Look

From Visual: the animated dashboard, illustrated cards, nebula and alchemy backgrounds, artwork, typography and colours. See [Visual design](VISUAL-DESIGN.md).
