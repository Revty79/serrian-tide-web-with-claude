# Progress

**Phase:** ready for the owner to use and compare. The site is not open to the public, and no real money can move.

| | |
|---|---|
| Based on | serrian-tide-website `6009dede`, December 31, 2026, its work through 11B. [Handoff](HANDOFF-11B.md) |
| Database | One history in `drizzle/`: 398 tables |
| Tests | [Results](TEST-RESULTS.md) |
| Open | [Next steps](NEXT-STEPS.md), [known issues](KNOWN-ISSUES.md) |

## Done

1. **The game.** Characters, Campaigns, Worlds, libraries, Convergence, combat and the Atlas, with the original's rules and calculations. [Feature by feature](FEATURE-PARITY.md).
2. **The look.** The visual project's dashboard, artwork, typography and colours on every page.
3. **Accounts.** Website Owner, staff roles, the four levels, profiles, activity history.
4. **The Commons.** Global Chat, a board with posts and replies, private messages, friends, notices, privacy, reports and moderation. Campaign chat stays in its Campaign.
5. **Shop and memberships.** Products, versions, orders, refunds, promotions, creator sales and plans, with test payments. Creators sell their own Races, Creatures, Skills, Abilities, Items, Worlds, artwork and files.
6. **Worlds first.** A World lists what exists in it, with dates on its timeline. Create Campaign starts by choosing a World, or none.
7. **Moving data.** Copy everything, choose what to bring, bring in later changes, undo.
8. **The clean build.** Two database histories became one. Tables, functions, pages, scripts and pictures that nothing used are gone: 5,292 files became about 2,230, and 499 tables became 392. Existing databases convert with `npm run db:migrate`, which checks every record and keeps the old database.
9. **On a server.** One script, `serrian`, installs the site beside the old one, copies the old data, takes its place, goes back if needed, updates and backs up. [Server guide](SERVER.md).
10. **The rules check.** Every calculation was compared with the owner's rulings. 14 mistakes are fixed. A purse keeps parts of a coin and shows what is left over, and 81 Spells get the damage, healing or draining their text gives. Of 26 questions about the rules, one is open: mana and levels of Spells. [What the main site needs](rules/for-the-main-site-2026-12-31.md). [Rules check](rules/rules-check-2026-12-31.md).
11. **The wardrobe.** A Character has a screen for body, hair, beard and clothes. They can wear a shirt, trousers, boots, gloves, a belt, a cloak and a hat at once, each in its own color, with equipped gear at the right depth.
12. **The owner's 50 rulings.** [Some were settled further](rules/owner-rulings-added-2026-12-31.md), and [more on January 1](rules/owner-rulings-2027-01-01.md): Evolutions, carrying too much, armor layers, Dodge, Spells that grow, leaving people out of a Spell or adding them, changing or making up a Spell during play, bonuses and penalties that count in a fight, life given for Mana, Spells beyond the caster's Mana, Attributes past the maximum and Max Spheres. All are built and tested: bodies and healing, waking up, holds, carrying, casting, poison, armor layers, Fate Points, who sees a roll, and areas that hurt enemies while they help friends. No group has played with them yet. [What the site does with each](rules/owner-rulings-status-2026-12-31.md).
13. **The main site's work through 11B.** A G.O.D. keeps private adventures and prepares Sessions from them. On the map, Assisted is the normal setting: a trap or a chest waits for the G.O.D. People can search, sense danger, and be paused one by one, by Scene or all together. [What was brought over and what proves it](HANDOFF-11B.md).
14. **New artwork, all six steps.** Every Item, Creature, Race and Race form of the owner's library has its own picture. All 42 Races have a man and a woman. What somebody equips shows on them by itself, on the character sheet, on paper and on the battle map, and somebody in another form looks like it. The older sprites are gone. [How it works, and what has no picture yet](VISUAL-DESIGN.md#artwork-that-comes-with-the-site).
15. **The fight rules of January 1, 2027.** Called shots, giving up, messages about who falls, walking and flying, a step while dodging, stepping in after a Hold, raising the dead, Spells and venom that act every Round, abilities with a limit, and setting a fight aside to play another Scene. Spells can wait for a moment, use components, strike back when they fail and depend on their surroundings. One Quintessence throws a roll again. While a Character is made, points run out and a Race's maximum holds, and a rolled Fate Point stays on record. [Rule by rule](rules/fight-rules-2027-01-01.md).
16. **What a live fight could not do.** Healing Spells heal by themselves, in one part that moves on or in the whole body. Players may throw their own dice, and the G.O.D. corrects a roll that doesn't count yet. Falls and fires hurt, Health is given back, doors and things on the ground are within reach, people hand over and trade, and someone changes Form. One attack can hit several people, bare hands block, and several arrive at once. **Rest & rewards** lets everyone rest and hands out loot and money. [Gap by gap](rules/live-fight-gaps-2027-01-01.md).
17. **Every card moves.** Cards in Convergence, The Realms, Worlds, Memberships and the other pages have their own pixel scenes now, like the dashboard. [How they are made](VISUAL-DESIGN.md#the-moving-pictures).
18. **The owner's weapon sheet.** One button in Admin → System gives every weapon the sheet's numbers, without decimals, and weapons and armor five times the Durability. It makes a backup first and leaves what somebody changed since. Extra successes add damage to every single shot, and "Dodge rolls" can have a bonus of their own. [The sheet](rules/weapon-sheet-2027-01-01.md).
19. **Weapons and armor wear out in fights,** and each Campaign can turn that off. What a blow, a parry or a shot costs is the owner's ruling; what worn armor absorbs hurts whoever bites or punches it. Something broken stays and waits for a repair, and the G.O.D. sets what a piece has left. Arrows and bolts can be picked up again. [The rule](rules/durability-2027-01-01.md).
20. **Fights that got stuck go on.** That happened when nobody could answer a critical roll, when someone's turn came at the moment an attack began, when two attacks landed at once on someone who could pay to answer only one, when a hold came due while others still had to choose, and when the G.O.D. approved a critical hit as it was. A player who reaches the Scene late joins the fight on a square the G.O.D. picks. A Character made after the move from the old site can roll every Skill in a fight.
21. **Corrections and backups.** Every correction of records is a button in Admin → System. It shows what changes, makes a backup, and works on a site that has only some of the records. In the Migration Center the Website Owner can remove a backup that is no longer needed.
22. **Lost passwords.** Members get a link by email, sent through Resend once its key is on the server. It works once, for an hour, and signs out every device. Nothing tells whether an address has an account. Recovery codes work as before, and an administrator can make a link for someone who can't get into their email. [How to set it up](SERVER.md#email-for-lost-passwords).
23. **What the first practice evenings showed.** Somebody who falls unconscious or dies outside a fight is told so, and can only talk. A potion, a salve or an antidote names its Initiative cost in a fight. A new question in a fight scrolls into view, and the G.O.D. says once for everybody that nobody else steps in. The fight says before someone passes that they can't defend either.

## Continuing the work

Read [AGENTS.md](../AGENTS.md), then [ARCHITECTURE.md](ARCHITECTURE.md). The next task is the first unfinished line of work in [NEXT-STEPS.md](NEXT-STEPS.md).
