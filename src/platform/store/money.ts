/** Money is always whole cents. Percentages are hundredths of a percent (bps). */
export function money(cents: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
}
export const price = (cents: number | null, currency = "USD") => cents === null ? "Not priced" : cents === 0 ? "Free" : money(cents, currency);

/** Reads "4.99", "$4.99" or "5". Null when empty; undefined when it isn't an amount. */
export function readMoney(value: string): number | null | undefined {
  const text = value.trim().replace(/^\$/, "").replace(/,(?=\d{3}(\D|$))/g, "");
  if (!text) return null;
  const match = /^(\d{1,6})(?:\.(\d{1,2}))?$/.exec(text);
  return match ? Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0")) : undefined;
}
export const percentOf = (cents: number, percent: number) => Math.round(cents * percent / 100);
export const commissionOn = (cents: number, bps: number) => Math.round(cents * bps / 10_000);

export type Offer = { id: string; name: string; code: string | null; percent: number; productId: string | null; startsAt: Date; endsAt: Date | null; maximumUses: number | null; uses: number; active: boolean };
export type PricedLine = { productId: string; priceCents: number; discountCents: number; totalCents: number };

export function offerProblem(offer: Offer, now: Date): string | null {
  if (!offer.active || offer.startsAt > now) return "This code isn’t active.";
  if (offer.endsAt && offer.endsAt <= now) return "This code has expired.";
  if (offer.maximumUses !== null && offer.uses >= offer.maximumUses) return "This code has been used up.";
  return null;
}

/** One promotion applies to an order: whichever saves the customer the most. Discounts never stack. */
export function priceOrder(items: { productId: string; priceCents: number }[], offers: Offer[], code: string, now: Date) {
  const wanted = code.trim().toUpperCase();
  let problem: string | null = null;
  const entered = wanted ? offers.find(offer => offer.code?.toUpperCase() === wanted) : undefined;
  if (wanted) problem = entered ? offerProblem(entered, now) : "This code isn’t recognized.";
  const usable = offers.filter(offer => !offerProblem(offer, now) && (!offer.code || offer === entered));
  const lines = (offer?: Offer): PricedLine[] => items.map(item => {
    const discountCents = offer && (!offer.productId || offer.productId === item.productId) ? percentOf(item.priceCents, offer.percent) : 0;
    return { ...item, discountCents, totalCents: item.priceCents - discountCents };
  });
  const saving = (offer: Offer) => lines(offer).reduce((sum, line) => sum + line.discountCents, 0);
  const best = usable.filter(offer => saving(offer) > 0).sort((a, b) => saving(b) - saving(a) || (a === entered ? -1 : 0))[0];
  if (entered && !problem && saving(entered) === 0) problem = "This code doesn’t apply to anything in your cart.";
  const priced = lines(best), subtotalCents = priced.reduce((sum, line) => sum + line.priceCents, 0), discountCents = priced.reduce((sum, line) => sum + line.discountCents, 0);
  return { lines: priced, offer: best ?? null, problem, subtotalCents, discountCents, totalCents: subtotalCents - discountCents };
}

/** The same day next month or year. January 31 becomes the last day of February. */
export function addPeriod(from: Date, interval: "month" | "year") {
  const next = new Date(from), day = next.getUTCDate();
  next.setUTCDate(1);
  if (interval === "month") next.setUTCMonth(next.getUTCMonth() + 1); else next.setUTCFullYear(next.getUTCFullYear() + 1);
  next.setUTCDate(Math.min(day, new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate()));
  return next;
}
