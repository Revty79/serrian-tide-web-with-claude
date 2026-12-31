# Commercial systems

No real money can move yet. The only payment provider is a sandbox that shows a test payment page. The site says so wherever someone pays.

## Decisions only the owner can make

| Decision | Where | Until decided |
|---|---|---|
| Payment provider | Code and `SERRIAN_PAYMENTS` | Sandbox in development. With the setting empty, paid products show but can't be bought |
| Commission on creator sales | Admin → Shop → Rules | Creators can't sell paid products |
| Refund window in days | Admin → Shop → Rules | Customers can always ask, and staff decide each request |
| Whether a refund removes access | Admin → Shop → Rules | Staff choose for each refund |
| Whether plan limits are enforced | Admin → Shop → Rules | Usage is shown, nothing is blocked |
| Paying creators out | Not built | Earnings are recorded, never sent |
| Upgrading in the middle of a paid period | Not built | Plan changes start at the next renewal |
| Tax, invoices, licence terms | Not built | Needs professional advice |

## Levels

Player, G.O.D., Creator and Ascendant are one ladder. An account's level is its membership, whether it was paid for, given until a date, or set by hand.

- **Set a level by hand:** Admin → User Management, in the Level column. It has no end. Only the Website Owner can give Ascendant.
- **Give one until a date:** Admin → Memberships, or the member's account page.
- **Paid levels** can't be lowered by hand. They last to the end of what was paid for.
- **When a level ends,** the member keeps everything they made and can still open it. They can add more only if the level they have now leaves room.
- **The Website Owner** has every level and no limits.

Limits count only when **Enforce membership limits** is on in Admin → Shop → Rules. Turn it on when memberships start. From then on a free Player can open The Heavens from their Membership page, for the one Campaign their plan includes. Until then, staff decide who can run Campaigns.

## Plans in place now

These come from the owner's own accounts document in the visual reference project (`docs/accounts-and-authority.md`). Change them in Admin → Memberships.

| Plan | Campaigns | Worlds | Storage | Sells in the Shop | Monthly | Yearly |
|---|---|---|---|---|---|---|
| Player | 1 | 0 | 2 GB | No | Free | Free |
| G.O.D. | 3 | 1 | 10 GB | No | $4.99 | $49.99 |
| Creator | 7 | 3 | 25 GB | Yes | $9.99 | $99.99 |
| Ascendant | No limit | 9 | 50 GB | Yes | Given by the Website Owner | |

Extra hosting each month: one Campaign $2.99, one World $4.99, 5 GB of storage $0.99.

## What exists

- **Shop:** search, categories, product pages, cart, codes, checkout, order history and a library of what you own.
- **Products:** Worlds, adventures, series, maps, character expansions, content packs, books and handouts. A product has versions with files. Buyers get later versions.
- **Memberships and hosting:** subscribe, change plan, cancel, resume. Levels, gifts and extra hosting come from Admin.
- **Creator Workspace:** draft, submit for review, publish, see sales and earnings.
- **Admin:** products, creator review, orders, refunds, promotions, plans, prices and rules. Every change is recorded.

## Rules the code keeps

- The server works out every price. The browser only sends which product.
- Money is whole cents. One promotion applies per order, whichever saves the most.
- The commission rate is stored with each order line, so changing it never rewrites past sales.
- Access follows a genuine, signed payment message, never the return page. A repeated message changes nothing.
- A refund never exceeds what was paid. A failed renewal ends the membership at the end of the paid time, and nothing the member made is deleted.
- Content bought in the Shop is separate from a Character's credits and in-game shops.

## Adding a real provider

1. Choose a company and tell the developer. This is the owner's decision.
2. Write one object that matches `PaymentProvider` in `src/platform/store/provider.ts`: start a payment, cancel, refund, change renewal, and read a signed notification.
3. Add its name to `providers`, set `SERRIAN_PAYMENTS`, and put its keys in `.env.local`, never in Git.
4. Run `tests/platform/store.test.mts` against it in the company's own test mode, covering repeated, failed, late and out-of-order messages.
5. Decide the open questions above before accepting real money.
