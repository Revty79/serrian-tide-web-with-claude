# Visual design

## Where it comes from

The look follows the owner's visual reference (`Serrian-tide-web-final` at `3428b1d`), whose permanent dashboard is **Animated Windows**: seven large living scenes that open to the site's destinations. Layouts of working screens follow the original site, which the owner asked to keep.

| Taken from the visual reference | Kept from the original site |
|---|---|
| Dashboard scenes and motion, window styling, artwork, type and colours, account and Admin pages | Skills, Races, Creatures, Spells, Equipment, Inventory, Characters, NPCs, Campaigns, Worlds, Atlas and the tabletop |

## The default theme

New visitors see **Classic**, the violet galaxy of the visual reference. The original's green **Serrian Tide** preset is still there. An administrator can switch the whole site in Admin → Appearance.

## Rules for new screens

- **Colour comes from the theme.** Use the `--st-…` variables. A test refuses colour names, hex and rgba values in any stylesheet except `src/app/globals.css`, because a theme change must reach every page.
- **Work screens stay compact.** Lists, tables, tabs and side-by-side editors. No large cards, and no long single-column forms.
- **One slim header per page.** The navigation already shows the logo, the path and the account.
- **Scenes belong on entrances.** The dashboard and the first page of an area may have a large picture. Tools don't.
- **Motion can be stopped.** The dashboard has a pause button, and every animation respects the system's reduced-motion setting.
- **Write plainly.** Say what a control does and what happens next.

## Where styles live

| File | Holds |
|---|---|
| `src/app/globals.css` | Theme variables and shared controls (`st-button`, `st-control`) |
| `src/platform/ui/site.css` | One look for every screen: width, headers, spacing, surfaces |
| `src/platform/ui/platform.module.css` | Admin, account and community pages |
| `src/platform/ui/shop.module.css` | The Shop |
| `src/platform/ui/parts.tsx` | `Page`, `Panel`, `Table`, `Facts`, `Notice`, `Badge` and `Empty`, shared by the added pages |

`site.css` gives every screen the same frame. Its selectors begin with `html body` to win over a screen's own file without `!important`.

## Artwork that comes with the site

It is part of the program, in `public/art`, with its [license](../public/art/LICENSE.txt). Nothing about it is saved in a database until somebody chooses it for a record.

| Art | Files | Where it shows |
|---|---|---|
| Items | `items/<canonical ID>.webp` | Equipment, Inventory, shops, what a Character owns |
| Creatures | `creatures/<canonical ID>.webp` for the portrait, `.png` for the map figure | Creature lists and previews, NPCs made from a Creature, the battle map |
| Race forms | `forms/<form key>.webp` and `.png` | A Race's Appearance tab, a Character's form, the battle map while somebody is in the form |
| Race bodies | `races/<race>-m` and `-f`: `.png` for the map, `.webp` for the sheet, `-hand.webp` for the closed hand, `-look.webp` with hair for lists | Race lists, a Race's Appearance tab, every Character |
| Hair, beards, plain clothes | `wardrobe/<shape>-<m or f>/<piece>` | A Character's Appearance tab |
| Worn gear | `worn/<shape>-<m or f>/<canonical ID>` | On everyone who has the Item equipped |
| Held gear | `held/<canonical ID>` | In the hand of everyone who holds the Item |

There are six body shapes: human, elf, dwarf, small, orc and naga, each as a man and a woman. Hair, clothes and gear are drawn once for each shape, and every Race has one.

- **A record finds its picture by its ID and its name together**, and only when it is the site's own or has the same ID. `site-art.ts` decides that. Somebody's own Creature called Wolf gets nothing by itself.
- **What a person uploads or chooses always wins.** Removing it brings the site's picture back.
- **Nobody has to choose a look.** A Character without one follows their Race and sex and wears a plain shirt, trousers and boots. An NPC made from a Creature looks like it. `present-look.ts` puts a look together, the same way for the screen, the map and paper.
- **A Race offers bodies, forms and what else fits it. Clothes, armor and weapons belong to a Character.** The body of one Race can't be given to another.
- **Gear shows by itself.** Equipping an Item puts it on the figure, and taking it off removes it. Nothing about it is saved with the look. The order from the skin outward is in `sprite-artwork.ts`. The weapon that is ready goes in the right hand, the next one in the left.
- **The figure on the character sheet** lies in layers of 460 × 880 pixels. `data/art/shapes.json` says where the hand and the hit numbers are.
- **The sprites from before are gone.** The database still knows their names, so an old saved look opens and shows the new artwork instead.
- **Every map figure is one sheet:** four rows (front, left, right, back) of six poses, 128 pixels each. Its asset ID is made from its file name, and saved looks remember it. Never rename a file.
- **The example packages for artists** are made from this artwork when somebody asks for one.
- **To bring in more,** put the finished folder anywhere and run `node --import tsx tools/art.mjs <folder>`. It lists what is new, replaced or skipped. Add `--write` to bring the files in, and commit `public/art` and `data/art` together.

### What has no picture yet

Every Item, Creature, Race and Race form of the owner's library has one, and every weapon and piece of armor shows on a figure. These are missing:

- Tools and other general equipment in somebody's hand, such as a Torch, a Shovel or a Lute, and sights and other parts on a weapon. The Item itself has its picture.
- Hair and beards for Naga Orang on the map.
- Shields. The library has no shield Item either.
- 77 of the 90 Creatures, and some Races, of the starter library that a new site begins with. The owner's own library has other names.

## Checking a change

Look at it in a browser at a wide and a phone width, with a real amount of content. Then run the appearance tests:

```
node --import ./tests/css-modules.mjs --import tsx --test src/features/appearance/*.test.ts
```
