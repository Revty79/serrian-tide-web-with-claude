# The weapon sheet, January 1, 2027

The owner went through every weapon and gave the site a sheet with the right numbers. They asked for every weapon to match it: "Match weapons by name and Backup ID. A blank cell means leave what's there. It doesn't mean zero." Later the same day: "always go with he sheet let me check on the firearms, nothing should have a decimal in damage or anyghitn else". For the decimals: "tell him to round them up". For Durability: "enter 5x the ammount on the sheet please", and for armor, "same".

The sheet has 389 weapons. Everything that changes is in `data/weapons/sheet.json`: 1,093 numbers of 454 weapons, rounds, power cells and armors, each as what was imported and what it should be. **Admin → System → Weapon sheet** puts them in after making a backup. A library brought over from the main site later has the old numbers, and gets the same button.

- **Only what is still as it was imported changes.** A number that somebody entered since stays, and the page lists it with the sheet's number.
- **A weapon is found by its Item ID**: "Match weapons by their Item ID, and check that it still works on a server where I only brought over some of the records." One that was renamed is still corrected, and the page shows both names. The starter library has other Items under the same IDs, so an Item that didn't come from the original site also needs the same name. A site with only some of the records corrects those, and shows the button again when more are brought over.
- **Durability is five times the number on the sheet.** Armor isn't on the sheet and gets five times what it came with. Every number in the file is already multiplied, so pressing the button twice can't multiply twice. Arrows, bolts and other rounds keep theirs.
- **No number of a weapon has a decimal any more.** The time between shots of 20 firing modes, what 26 rounds add to it, and what one charge costs to fill in two power cells are rounded up.
- **Skills, linked rounds and damage types** already agreed with the sheet.
- **The sheet's Type is a group** (Gun, Melee, Bow, Crossbow, Improvised). The site keeps its finer types, such as Rifle or Sword, because a gun's type decides how it fires. Every one belongs to the group on the sheet.
- **A bow's whole shot is one cost.** Nock, draw and shoot stand under "Nock / Draw / Shoot Initiative", which the site charges once. The sheet's number for the attack is that cost, so it stands in both places.
- **A crossbow with a lever costs its shot, and then the lever before the next one.** The Repeating Crossbow works it for 3 Initiative. Other crossbows reload.

## Left as it was, because the sheet leaves it open

- The Initiative between follow-up shots of the .300 Winchester Magnum and .338 Lapua precision rifles and the 7.62x51 Heavy Infantry rifle. The owner is checking the firearms.
- What a weapon does besides damage: how much harder a flail is to block or parry, how trapping, disarming, tripping and entangling work, which bonuses a mounted Lance charge doubles, how much armor a pick or a Stiletto goes through, and how a blast weakens with distance. Until there is a ruling the G.O.D. decides these at the table.

The tests are in `tests/platform/weapon-sheet.test.mts`.
