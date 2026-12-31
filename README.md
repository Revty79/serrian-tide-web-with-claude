# Serrian Tide

The website for the Serrian Tide tabletop role-playing game. G.O.D.s write Worlds and run Campaigns; players build Characters and play at a live table with maps, percentile dice and combat. It also has a community, memberships and a shop.

| | |
|---|---|
| Address | http://localhost:3200 |
| Database | `serrian_tide_claude`, and no other |
| Built with | Next.js, React, Drizzle and PostgreSQL |

## Install

On a server with Docker, follow the [server guide](docs/SERVER.md): `./serrian install`. To run the site on your own computer, or without Docker:

You need [Node.js 24](https://nodejs.org) or later, PostgreSQL 18, and a database login that may create databases. The same commands work on Windows and Ubuntu.

```
npm ci
npm run setup -- --database "postgresql://ROLE:PASSWORD@127.0.0.1:5432/serrian_tide_claude"
npm run site -- start
```

Setup writes `.env.local` with a new secret, creates the database and builds the site. If you make the database login yourself in pgAdmin, turn on **Create databases?** under its Privileges. For a public address, put a web server with HTTPS in front and set `BETTER_AUTH_URL` to that address.

## First steps

1. Open http://localhost:3200 and register your account.
2. Run `npm run owner -- <your username>` to become the Website Owner.
3. To bring your data over from the original site, follow the [migration guide](docs/MIGRATION-GUIDE.md).
4. In **Admin → System**, choose **Mark as official** so everyone sees the official Races, Skills, Creatures, Spells and items.

## Everyday commands

| Command | |
|---|---|
| `npm run site -- start` | Start in the background. Also `stop` and `status` |
| `npm run doctor` | Check everything the site needs, with advice |
| `npm run backup` | Save the database and uploaded files |
| `npm run backup -- restore <name> --confirm "RESTORE BACKUP"` | Go back to a backup |
| `npm run update -- <version>` | Back up, build, update the database and switch. Goes back by itself if the new version isn't healthy |

## Developing

| Command | |
|---|---|
| `npm run dev` | The site with live reload, port 3200 |
| `npm run dev:test` | A separate test site on port 3210 with a disposable database |
| `npm run typecheck`, `npm run lint` | |
| `npm run test:unit` | Game rules and screens |
| `npm run test:platform` | Accounts, levels, community, Shop and transfer. Needs PostgreSQL |
| `npm run test:journeys` | Real browsers against the test site. Needs `npm run dev:test` |
| `npm run original` | What the main site has added since its work was last brought here |

Read [CLAUDE.md](CLAUDE.md) before changing anything.

## Documents

- [Progress](docs/DEVELOPMENT-PROGRESS.md), [next steps](docs/NEXT-STEPS.md) and [known issues](docs/KNOWN-ISSUES.md)
- [What it does, compared with the original](docs/FEATURE-PARITY.md) and [test results](docs/TEST-RESULTS.md)
- [Architecture](docs/ARCHITECTURE.md) and [database](docs/DATABASE-COMPATIBILITY.md)
- [Running it on a server, and replacing the old site](docs/SERVER.md)
- [Moving data from the original site](docs/MIGRATION-GUIDE.md)
- [Visual design](docs/VISUAL-DESIGN.md)
- [Memberships, Shop and the decisions still open](docs/COMMERCIAL-SYSTEMS.md)
- [Game rules and rulings](docs/rules/README.md)
