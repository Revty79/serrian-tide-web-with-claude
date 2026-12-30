# Database compatibility

## What matches the original

The `public` schema is the original site's schema, built by the original's own 196 migrations in their original order. No table, column, identifier or constraint in it was changed. A database from the original site at any of those migrations can be brought forward.

This project's tables are all in the `platform` schema. They refer to `public` accounts and Campaigns, but nothing in `public` refers back.

## Two migration histories

| History | Folder | Ledger |
|---|---|---|
| Original | `drizzle/` | `drizzle.__drizzle_migrations` |
| Added | `drizzle-platform/` | `drizzle.__platform_migrations` |

`npm run db:migrate` applies both, original first. `npm run db:check` compares each applied migration with the file it came from and changes nothing. It stops with an error if a database was built from different files.

New tables for this project:

```
npx drizzle-kit generate --config drizzle.platform.config.ts --name <name>
npm run db:migrate
```

Never add a file to `drizzle/`. That would break later updates from the original.

## Which databases may be changed

| Name | Use |
|---|---|
| `serrian_tide_claude` | The website |
| `serrian_tide_claude_test_…` | Tests and rehearsals. Created and removed freely |
| Any other name | Refused |

`serrian_tide_dev` can be read by the transfer tool. The connection is opened read-only.

## Identifiers

Records copied from the original keep their identifiers. Records made here start above 1,000,000, so the two never meet and later updates can still be matched.

## Requirements

- PostgreSQL 18. The role needs permission to create databases for transfers and tests.
- No PostgreSQL extensions.

## Times

Every connection uses UTC. A database that was used on a computer set to another time zone may hold some times written by PostgreSQL's own clock in that zone. Copied times are kept exactly as they were. See [KNOWN-ISSUES.md](KNOWN-ISSUES.md).
