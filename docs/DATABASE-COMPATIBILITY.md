# Database

## One history

Every table is in the `public` schema, and `drizzle/0000_serrian_tide.sql` creates nearly all of it: 392 tables with their rules, functions, triggers and starting rows. Later changes are small numbered files after it, such as `0005_adventures.sql`, which adds four tables. There are 398 now. The ledger is `drizzle.__drizzle_migrations`.

```
npm run db:generate -- --name <what-changed>   make a file from src/db
npm run db:migrate                             apply what is missing
npm run db:check                               compare, change nothing
```

Never edit a file a real site has already used. `db:check` notices.

## Coming from the earlier layout

Before December 31, 2026 this project kept the original site's 196 migrations and a second history in a `platform` schema. `npm run db:migrate` recognizes such a database and rebuilds it:

1. It stops anyone from saving, and makes a new database from the single file.
2. It copies every record as exact text, then reads each one back and compares it.
3. It lists any record that has no place in the new layout.
4. It swaps the names. The old database is kept whole as `serrian_tide_claude_test_previous_…`.

107 tables went away. All were empty, and nothing in the site used them. Two unused columns went too.

## Backups and dumps from the original site

The Migration Center restores the original's backup into a scratch database and moves its records into this layout the same way, matching tables and columns by name. Four things have a different place here and are moved there: a Campaign's Fate choice, a Character's Fate roll, an armor Item's layer and an adventure's pictures. [What is kept](HANDOFF-11B.md#bringing-in-records-of-the-main-site). An older backup works as long as it has what each record needs. Anything without a place here is counted and shown. Identifiers don't change. See the [migration guide](MIGRATION-GUIDE.md).

## Which databases may be changed

| Name | Use |
|---|---|
| `serrian_tide_claude` | The website |
| `serrian_tide_claude_test_…` | Tests, rehearsals and kept earlier versions |
| Any other name | Refused |

`serrian_tide_dev` can be read by the transfer tool. The connection is opened read-only.

## Identifiers

Records copied from the original keep their identifiers. Records made here start above 1,000,000, so the two never meet and later updates can still be matched.

## Requirements

- PostgreSQL 18. The role needs permission to create databases.
- No PostgreSQL extensions.

## Times

Every connection uses UTC. A database that was used on a computer set to another time zone may hold some times written by PostgreSQL's own clock in that zone. Copied times are kept exactly as they were. See [KNOWN-ISSUES.md](KNOWN-ISSUES.md).
