# Serrian Tide

The website for the Serrian Tide tabletop role-playing game. G.O.D.s write Worlds and run Campaigns; players build Characters and play at a live table with maps, percentile dice and combat. It also has a community and a shop.

This is an independent project. It combines the working game systems of the original site with the look of the visual reference, and adds memberships, commerce, staff tools and data transfer.

| | |
|---|---|
| Game systems from | `serrian-tide-website` at `4a2ad13` |
| Look from | `Serrian-tide-web-final` at `3428b1d` |
| Address | http://localhost:3200 |
| Database | `serrian_tide_claude`, and no other |

## Install

You need [Node.js 24](https://nodejs.org) or later, PostgreSQL 18, and a database login that may create databases.

**Windows**, in PowerShell:

```powershell
.\windows\SerrianTide.ps1 Install -Database "postgresql://ROLE:PASSWORD@127.0.0.1:5432/serrian_tide_claude"
.\windows\SerrianTide.ps1 Start
```

If Windows blocks the script, run `Set-ExecutionPolicy -Scope Process RemoteSigned` first. It applies to that window only.

**Ubuntu:**

```bash
npm ci
npm run setup -- --database "postgresql://ROLE:PASSWORD@127.0.0.1:5432/serrian_tide_claude"
npm run site -- start
```

`ubuntu/serrian-tide.service` keeps it running after a restart. For a public address, put a web server with HTTPS in front and set `BETTER_AUTH_URL` to that address.

Setup writes `.env.local` with a new secret, creates the database, applies the migrations and builds the site.

## First steps

1. Open http://localhost:3200 and register your account.
2. Run `npm run owner -- <your username>` to become the Website Owner, with Player, G.O.D. and administrator access.
3. To bring your data over from the original site, follow the [migration guide](docs/MIGRATION-GUIDE.md).
4. In **Admin → System**, choose **Mark as official** so everyone sees the official Races, Skills, Creatures, Spells and items.

## Everyday commands

| Windows | Any system | |
|---|---|---|
| `.\windows\SerrianTide.ps1 Start` | `npm run site -- start` | Start in the background |
| `.\windows\SerrianTide.ps1 Stop` | `npm run site -- stop` | Stop |
| `.\windows\SerrianTide.ps1 Check` | `npm run doctor` | Check everything the site needs, with advice |
| `.\windows\SerrianTide.ps1 Backup` | `npm run backup` | Save the database and uploaded files |
| `.\windows\SerrianTide.ps1 Restore -Name <name>` | `npm run backup -- restore <name> --confirm "RESTORE BACKUP"` | Go back to a backup |
| `.\windows\SerrianTide.ps1 Update -To <version>` | `npm run update -- <version>` | Back up, build, migrate and switch. Goes back by itself if the new version isn't healthy |

## Developing

```
npm run dev              the site with live reload, port 3200
npm run dev:test         a separate test site on port 3210 with a disposable database
npm run typecheck
npm run lint
npm run validate:unit    game rules and services
npm run test:platform    accounts, community, Shop, transfer (needs PostgreSQL)
npm run test:journeys    real browsers against the test site (needs npm run dev:test)
npm run check:original   the original project's own end-to-end checks
```

Read [CLAUDE.md](CLAUDE.md) before changing anything.

## Documents

- [Development progress](docs/DEVELOPMENT-PROGRESS.md) and [next steps](docs/NEXT-STEPS.md)
- [Feature parity](docs/FEATURE-PARITY.md), [test results](docs/TEST-RESULTS.md) and [known issues](docs/KNOWN-ISSUES.md)
- [Architecture](docs/ARCHITECTURE.md), including how to bring in later work from the original
- [Database compatibility](docs/DATABASE-COMPATIBILITY.md) and [migration guide](docs/MIGRATION-GUIDE.md)
- [Visual design](docs/VISUAL-DESIGN.md)
- [Commercial systems](docs/COMMERCIAL-SYSTEMS.md) and the decisions still open
- [The original project's README](docs/upstream/README.md)
