# Moving the original site's data here

The original database is only ever read. Everything happens on a copy.

On the server, `./serrian collect` does the preparation below for you. See the [server guide](SERVER.md).

## Before you start

You need two things from the computer that runs the original site.

1. **A database backup.** In PowerShell:

   ```powershell
   & "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe" -h localhost -U postgres -d serrian_tide_dev -Fc -f "D:\serrian-tide-web-with-claude\.local\import\serrian_tide_dev.dump"
   ```

   Change the port or user if yours differ. It asks for that database's password.
2. **The `storage` folder.** Uploaded artwork, terrain and height maps are files, so they aren't in the database backup. The artwork folder inside it is called `atlas-assets`, or `artwork` on the original's server.

This site's own database login must be allowed to create databases, because copies are made in a separate one. In pgAdmin: **Login/Group Roles**, right-click the login, **Properties**, **Privileges**, **Create databases?**

## In the website

Sign in as the Website Owner and open **Admin → Migration Center**.

1. Select the backup. If you didn't save it in `.local\import`, choose **Add a backup file**.
2. Choose **Check this copy**. The site restores the backup into a scratch database, moves its records into this site's tables and reports what it holds: accounts, Characters, Campaigns, library records, passwords that keep working, and anything that needs attention. The website doesn't change.
3. Decide how much to bring: [only what you choose](#bring-only-what-you-choose), or [everything](#copy-everything).
4. Under **Uploaded artwork and map files**, enter the path of the original `storage` folder and choose **Copy files**.
5. Open **Admin → System**. **Official libraries** lists every record that isn't official yet, by name. Tick what is ready and choose **Mark as official**. Everyone then sees those records. What was already official on the old site stays official.

When you don't need a backup any more, choose **Remove** beside it. That deletes the file here and everything that was read from it. What you already brought over stays, and can still be undone.

What was here before step 3 moves to a recovery copy. **Undo** under Past transfers brings it back.

### Bring only what you choose

1. Select **Choose what to bring**. Tick a whole row, such as Races, or choose **Pick** to search it and tick single records.
2. Choose **See what this brings**. The table shows what you ticked, what comes along because something needs it, and what stays out. Nothing has changed yet.
3. Type `BRING THESE` and choose **Bring these**.
4. To bring more later, check the copy again and tick the rest. Records you already brought say **here already**.

What to expect:

- **The first time, the site starts over from your choices.** The libraries here before, including the starter set, move to the recovery copy, because both sites use the same record numbers for different things. Areas you leave out start empty until you bring them.
- **Accounts here stay**, with their password, access, settings, Shop records and open sign-ins. If the same username and email exist on both sites, they count as one person: the original's records, this site's password.
- **A Campaign comes whole**, with its Characters, NPCs, Sessions, towns, in-game shops, its own copy of a World, and the accounts of the people in it.
- **Library records whose maker stays behind** go to the Website Owner's name.
- **Later choices are added** to what is here. Your edits here stay.
- **What you leave out stays out.** *Bring in changes* skips it until you tick it.

### Copy everything

Pick your own administrator account from the original; it becomes the Website Owner. Type `COPY EVERYTHING`, then sign in again with your original username and password. This site becomes an exact copy, and its own accounts move to the recovery copy.

## Later updates

You can keep using the original and bring its newer work over again. Make a new backup, check it, and choose **Bring in changes**.

| The record | What happens |
|---|---|
| New in the original | Added |
| Changed in the original, untouched here | Updated |
| Changed here, untouched in the original | Kept as it is here |
| Changed in both | Kept as it is here, and listed for you to decide |
| Deleted in the original | Kept here |

## What is checked

- The backup really comes from the original site. Anything in it that has no place here is counted and shown.
- Every record is compared with its source, table by table, after copying.
- Records that point at something missing stop a full copy.
- Older backups work too. One from before Campaigns listed their Creatures (December 29, 2026) gets those lists, filled the way the original's own update filled them.
- Sign-in sessions and one-time codes are never copied. Password hashes are, so passwords keep working.

## If it stops

The website stays as it was, and you can press the button again.

| Message | What to do |
|---|---|
| Its database login isn't allowed to make a copy | Turn on **Create databases?** as described above |
| pgAdmin is connected with another login | In pgAdmin, right-click the site's database and choose **Disconnect from database** |

## From the command line

```
npm run transfer -- rehearse
node tools/transfer.mjs review --choices <file.json>
node tools/transfer.mjs choose --choices <file.json>
node tools/transfer.mjs replace --owner <username>
npm run transfer -- update
npm run transfer -- compare
npm run transfer -- fetch
node tools/transfer.mjs files --from <storage folder>
npm run transfer -- undo
```

A choices file maps areas to `true` or to a list of record numbers, for example `{"races": true, "campaign": ["[\"3\"]"]}`. The areas are `skill`, `races`, `creatures`, `items`, `derived_ability`, `campaign`, `world`, `user` and `chat_room`.

Lines with an option start with `node`, because PowerShell's npm keeps options for itself. The newest `.dump` in `.local/import` is used unless you add `--file <backup.dump>`.

## Moving this site to another computer

1. On the old one, run `npm run backup`. It saves the database and all uploaded files under `.local/backups`.
2. On the new one, install the site (see the [README](../README.md)) and copy that backup folder to the same place.
3. Run `npm run backup -- rehearse <name>`, then `node tools/backup.mjs restore <name> --confirm "RESTORE BACKUP"`.

Backups hold private data. `.local` is never committed; keep other copies somewhere safe.
