# Moving the original site's data here

The original database is only ever read. Everything happens on a copy.

## Before you start

You need two things from the computer that runs the original site.

1. **A database backup.** In PowerShell:

   ```powershell
   & "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe" -h localhost -U postgres -d serrian_tide_dev -Fc -f "D:\serrian-tide-web-with-claude\.local\import\serrian_tide_dev.dump"
   ```

   Change the port or user if yours differ. It asks for that database's password.
2. **The `storage` folder.** Uploaded artwork, terrain and height maps are files, so they aren't in the database backup.

## In the website

Sign in as an administrator and open **Admin → Migration Center**.

1. Select the backup. If you didn't save it in `.local\import`, choose **Add a backup file**.
2. Choose **Check this copy**. The site restores the backup into a scratch database, brings it up to date and reports what it holds: accounts, Characters, Campaigns, library records, passwords that keep working, and anything that needs attention. The website doesn't change.
3. Choose **Copy everything** the first time. Pick your own administrator account; it becomes the Website Owner. Type `COPY EVERYTHING`.
4. Sign in again with your original username and password.
5. Under **Uploaded artwork and map files**, enter the path of the original `storage` folder and choose **Copy files**.
6. Open **Admin → System** and choose **Mark as official**. Library records that match the official release then become visible to every account.

What was here before step 3 moves to a recovery copy. **Undo** under Past transfers brings it back.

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

- The backup really comes from the original site, at a migration this release knows.
- Every record is compared with its source, table by table, after copying.
- Records that point at something missing stop a full copy.
- Sign-in sessions and one-time codes are never copied. Password hashes are, so passwords keep working.

## From the command line

```
npm run transfer -- rehearse
npm run transfer -- replace --owner <username>
npm run transfer -- update
npm run transfer -- compare
npm run transfer -- files --from <storage folder>
npm run transfer -- undo
```

The newest `.dump` in `.local/import` is used unless you add `--file <backup.dump>`.

## Moving this site to another computer

1. On the old one, run `npm run backup`. It saves the database and all uploaded files under `.local/backups`.
2. On the new one, install the site (see the [README](../README.md)) and copy that backup folder to the same place.
3. Run `npm run backup -- rehearse <name>`, then `npm run backup -- restore <name> --confirm "RESTORE BACKUP"`.

Backups hold private data. `.local` is never committed; keep other copies somewhere safe.
