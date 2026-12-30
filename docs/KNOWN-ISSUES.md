# Known issues

## Needs something from the owner

- **The original data arrives when the owner chooses it.** Their backup passed the check and a full rehearsal on copies. Moving it into the real site is their step. See the [migration guide](MIGRATION-GUIDE.md).
- **Business decisions are open:** payment provider, commission, refund rules, payouts, tax. See [COMMERCIAL-SYSTEMS.md](COMMERCIAL-SYSTEMS.md).
- **Five later Skills aren't on the official list.** Firearm, Handgun, Rifle, Shotgun Mastery and Automatic Fire Control were added to the original after its official list was written. Players can't see them until you decide. Admin → System has a separate checkbox for them.
- **Email.** Password recovery uses the original's mail settings. Without them, nobody receives a recovery message.

## Found in the original site

- **Refusals lose their wording on a live site.** The original explains problems by throwing an error from the server ("Move at least one Race into the Campaign first"). A production build of Next.js hides that text and shows "Minified React error #441" instead. It works in development, so it is easy to miss. This project fixes it in one place, described in [ARCHITECTURE.md](ARCHITECTURE.md). The original still has the fault wherever it runs from a production build.

## Limits

- **Memory.** The development server grows to several GB once many pages have been opened, and a build needs about 4 GB. Everyday use should run the built site (`npm run site -- start`), which needs a few hundred MB.
- **Temporary space.** Browsers and builds use the system's temporary folder. With a nearly full drive C:, programs can stop without a clear message. The Windows script uses the project's own folder instead. For other commands, set `TEMP` and `TMP` to a folder on a larger disk.
- **Older times may be off.** The original site wrote some times with PostgreSQL's own clock. If that PostgreSQL ran in Mountain Time, those times read up to seven hours early here. They are copied exactly as they were, because guessing would damage the correct ones.
- **Uploaded files aren't in a database backup.** Copy the original `storage` folder too. The Migration Center lists what is missing.
- **Tabletop passes 10 to 12** haven't been started in the original, so they aren't here. See [the tabletop status](architecture/tabletop-rebuild/STATUS.md).
- **The old combat pages** say "Coming Soon", as in the original. Combat runs in Convergence.
- **A plan change starts at the next renewal.** Charging the difference in the middle of a period needs a decision and a real payment provider.
