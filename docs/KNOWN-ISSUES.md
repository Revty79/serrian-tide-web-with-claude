# Known issues

## Needs something from the owner

- **Business decisions are open:** payment provider, commission, refund rules, payouts, tax. See [COMMERCIAL-SYSTEMS.md](COMMERCIAL-SYSTEMS.md).
- **Spells that lost their numbers.** The first import from the owner's Spell sheet couldn't read some amounts and used 1 instead. Admin → System corrects them with one button for each kind: amounts, allies and enemies, growing with the caster, bonuses and penalties. Nine Spells name no amount in their text, so the owner looks those up. The healing parts don't say whether their amount is for every injured part of the body or for one, so the G.O.D. applies healing Spells by hand in a fight. Most of the 371 Spells still cost different mana than on the sheet, which waits for the owner. The main site has the same records.
- **Rules questions.** Mana and levels of Spells are open in the [rules check](rules/rules-check-2026-12-31.md). The 50 rulings leave some details open too, such as what Poison Resistance does. [The list](rules/owner-rulings-status-2026-12-31.md#gaps-the-rulings-leave-open) says what the game does until the owner decides.
- **Armor needs its layers.** Two pieces of armor add up only when each one names its layer. None of the owner's armor Items does yet, so the G.O.D. is asked. An administrator sets it on the Item, under Armor.
- **A lost password.** The site sends no email. People get back in with recovery codes they saved in their Profile. Someone who lost both can't be helped from Admin yet. Decide before launch whether to add email or a staff tool.

## Found in the original site

- **Refusals lose their wording on a live site.** The original explains problems by throwing an error from the server ("Move at least one Race into the Campaign first"). A production build of Next.js hides that text and shows "Minified React error #441" instead. It works in development, so it is easy to miss. This project fixes it in one place, described in [Architecture](ARCHITECTURE.md). The original still has the fault wherever it runs from a production build.

## Limits

- **Memory.** The development server grows to several GB once many pages have been opened, and a build needs about 4 GB. Everyday use should run the built site (`npm run site -- start`), which needs a few hundred MB.
- **Temporary space.** Browsers and builds use the system's temporary folder. With a nearly full drive C:, programs can stop without a clear message. Set `TEMP` and `TMP` to a folder on a larger disk.
- **Older times may be off.** The original site wrote some times with PostgreSQL's own clock. If that PostgreSQL ran in Mountain Time, those times read up to seven hours early here. They are copied exactly as they were, because guessing would damage the correct ones.
- **Uploads through Cloudflare stop at 100 MB** on its free plan. The Shop accepts files up to 200 MB. Larger ones work from the home network.
- **Uploaded files aren't in a database backup.** Copy the original `storage` folder too. The Migration Center lists what is missing.
- **The tabletop is built through 11B.** 11C has not been started. The [handoff](HANDOFF-11B.md#known-gaps) lists the gaps of this stage. The owner's [fight rules of January 1](rules/fight-rules-2027-01-01.md) are all in the live fight.
- **What the G.O.D. still handles by hand in a live fight.** An attack that hits an area or several targets at once. Dice thrown on a real table: the site throws every attack and defense. Changing Form. Picking something up, opening a door or trading. Blocking or parrying without a weapon. Healing or hurting a Creature outside an attack. What a Creature's ability does when it is only written in words. Bringing in several Creatures at once after the fight has begun: they come one by one.
- **A Campaign's setting for traps and chests is kept with the Session it was chosen in.** Deleting that Session forgets it, and the Campaign goes back to an earlier choice or to Assisted.
- **Artwork storage only grows.** Artwork can be archived, not deleted, and an upload that was discarded still counts. Pictures on tabletop handouts are kept in the database and aren't counted yet.
- **A plan change starts at the next renewal.** Charging the difference in the middle of a period needs a decision and a real payment provider.
