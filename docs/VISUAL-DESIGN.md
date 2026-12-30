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
| `src/platform/ui/site.css` | One look for the original's screens: width, headers, spacing, surfaces |
| `src/platform/ui/platform.module.css` | Admin, account and community pages |
| `src/platform/ui/shop.module.css` | The Shop |
| `src/platform/ui/parts.tsx` | `Page`, `Panel`, `Table`, `Facts`, `Notice`, `Badge` and `Empty`, shared by the added pages |

Restyling from `site.css` leaves the original's own files alone, so later updates merge cleanly. Its selectors begin with `html body` to win over them without `!important`.

## Checking a change

Look at it in a browser at a wide and a phone width, with a real amount of content. Then run the appearance tests:

```
node --import ./scripts/register-test-css.mjs --import tsx --test src/features/appearance/*.test.ts
```
