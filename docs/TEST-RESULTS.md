# Test results

Run on December 30, 2026, on Windows 11 with Node.js 24 and PostgreSQL 18. All data was made up, except where a copy of the real database is named.

| Check | Command | Result |
|---|---|---|
| Types | `npm run typecheck` | No errors |
| Code style | `npm run lint` | No warnings |
| Game rules and screens | `npm run test:unit` | 2,139 of 2,139 |
| Services on a real database | `npm run test:platform` | 91 of 91 |
| Browser journeys, on the built site | `npm run test:journeys` | 8 of 8 |
| Production build | `npm run build` | Succeeds |

## Browser journeys

| Journey | What people do in it |
|---|---|
| account | Change a name, picture, motion and password. Other devices are signed out |
| admin | Claim ownership, set all four levels, staff roles, suspend, history |
| community | Four people: Global Chat, board, replies, friends, private messages, notices, privacy, search, mute, report, block, pause, new topic, archive. Six screen widths from 360 to 1920 |
| play | Write a World, draw a map, start a Campaign, invite two players, build Characters, a private percentile check, a fight, close the Session |
| store | Sell, review, buy with test payments, download, refund, subscribe, renew, limits |
| worlds | List what exists in a World with dates, then start Campaigns with and without a World |
| tour | 58 pages on a computer and a phone: each opens, has a heading, shows no errors and never scrolls sideways |
| transfer | Check a copy, choose records, undo, copy everything, sign in with the original password, undo |

## The real database

The change to one database history was rehearsed on a copy of the real database: 48,374 records moved, and a separate comparison of every record found no differences.

## Not tested

- A real payment company, email, and a public server with HTTPS.
- Many people at once. The largest test has four.
- Firefox and Safari. Journeys use Chrome or Edge.
- A full evening of play with real people.
- Pages marked "Working" in [FEATURE-PARITY.md](FEATURE-PARITY.md) were opened and passed the original's own unit tests, but nobody walked through every control.
