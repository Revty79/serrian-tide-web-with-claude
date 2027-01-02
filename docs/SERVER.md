# Running the site on a server

One script, `serrian`, does everything on a server with Docker. It keeps the site, its database, uploaded files and backups in one folder.

You need Ubuntu (or another Linux) with [Docker](https://docs.docker.com/engine/install/ubuntu/) and its compose plugin, git, about 10 GB of free disk and 4 GB of free memory while it builds. You don't need Node.js or PostgreSQL on the server.

| Command | |
|---|---|
| `./serrian status` | Is everything in order? Gives advice if not |
| `./serrian update` | Installs the newest version. If anything fails, the site goes back to how it was |
| `./serrian backup` | Saves the database and uploaded files in `.local/backups` |
| `./serrian restore <name>` | Goes back to a backup. Without a name it lists them |
| `./serrian logs` | What the site has been reporting |

## Replacing the old site

The new site starts beside the old one, so you can try it first. The old site isn't changed at any point, and one command brings it back.

**Before the day**

1. Sign in to the server and get the site:

   ```
   sudo install -d -o "$USER" /apps/serrian
   git clone https://github.com/Revty79/serrian-tide-web-with-claude.git /apps/serrian
   cd /apps/serrian
   ./serrian install
   ```

   At the end it shows the address to try, such as `http://192.168.1.20:3203`. It works on your home network, not through the tunnel.
2. Open that address and register an account. Then make it the owner: `./serrian owner <your username>`.
3. Copy the old site's data: `./serrian collect`. It reads the old site's settings to find its database and artwork folder. The old site keeps running.
4. On the new site, open **Admin → Migration Center**. Select the newest copy, choose **Check this copy**, then **Copy everything**. Pick your own account as the owner.
5. Sign in with your username and password from the old site. In **Admin → System**, tick the library records everyone may see and choose **Mark as official**. What was official on the old site already is. Look around: your Worlds, Campaigns, Characters and pictures.

**On the day**

1. Choose a time when nobody is playing.
2. `./serrian go-live`. The old site stops and the new one takes its port, so the tunnel and your domain name stay as they are. It uses the `https://` addresses the old site had. To use others, name them: `./serrian go-live https://example.com`.
3. Bring what people added since your first copy: `./serrian collect`, then **Migration Center → Check this copy → Bring in changes**. The old site has stopped, so nothing can be missed.

If something is wrong, `./serrian go-back` starts the old site again. Anything people did on the new site stays there and isn't copied to the old one.

Keep the old container and its database for a few weeks. After that they can be removed.

## Good to know

- **People sign in again once,** because the new site doesn't use the old site's sign-ins. Passwords stay the same.
- **After going live, sign in through the `https://` address.** The home network address no longer signs people in, because sign-ins are then only sent over HTTPS.
- **Making the copy by hand.** In pgAdmin, right-click the old database, choose **Backup**, format **Custom**, and a file name that ends in `.dump`. Add it in the Migration Center with **Add a backup file**.
- **Large files through Cloudflare.** Its free plan refuses uploads over 100 MB. The Shop accepts files up to 200 MB, so larger ones only work from the home network or with another plan.

## Email for lost passwords

Members can get a link by email when they forget their password. The site sends it through [Resend](https://resend.com). Without these settings it sends none and doesn't offer it. Saved recovery codes always work.

1. In Resend, verify your domain, then make an API key that may only send.
2. Add two lines to the `.env` file next to the script. Keep the quotation marks around the sender:

   ```
   RESEND_API_KEY=re_your_key
   SERRIAN_EMAIL_FROM="Serrian Tide <noreply@your-domain.com>"
   ```

3. Run `./serrian restart`. The site is away for a moment and comes back with the new settings.
4. In **Admin → System → Website**, choose **Send me a test email**. If something is wrong, it says what.

The key stays in `.env`. Never share that file or put the key anywhere else.

**Someone who can't get into their email:** open them in **Admin → User Management** and choose **Help them choose a new password**. You get a link to give them yourself. It works once, for an hour. Be sure that it is really them, because whoever has the link gets into the account. The activity history keeps who made it and why. Only the Website Owner can do this for administrators and staff, and nobody can for the Website Owner.

## A backup every night

Run `crontab -e` and add this line, with your own folder:

```
0 4 * * * cd /apps/serrian && ./serrian backup >> .local/backup.log 2>&1
```

Those backups are on the same disk as the site. Copy `.local/backups` to another computer now and then.

## Looking at the database with pgAdmin

The database only answers on the server itself, port 55432. In pgAdmin, register a server and use its **SSH Tunnel** tab with your usual server sign-in. On the **Connection** tab enter host `127.0.0.1`, port `55432`, username `serrian` and database `serrian_tide_claude`. The password is `SERRIAN_DATABASE_PASSWORD` in the `.env` file next to the script. Never share that file.

## If the old site is set up differently

The script expects the old container to be called `serriantide` and visitors to arrive on port 3003. If yours differ, name them when you install. The script remembers them:

```
SERRIAN_OLD_SITE=other-name SERRIAN_LIVE_PORT=8080 ./serrian install
```

## What is where

| | |
|---|---|
| `.env` | Settings and passwords, made by `install`. After you change one, run `./serrian restart` |
| `.local/import` | Copies of the old site's database |
| `.local/backups` | Backups |
| `storage` | Uploaded artwork and Shop files |
| Docker volume `serrian-tide_database` | The database |

`docker compose down -v` deletes the database. None of these commands use it, and neither should you.
