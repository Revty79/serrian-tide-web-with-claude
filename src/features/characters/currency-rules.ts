import { decimalAdd, decimalMultiply, decimalSubtract } from "@/lib/decimal";
import type { CharacterCampaignRules } from "./models";

type CurrencyDefinition = CharacterCampaignRules["derivedCurrencies"][number];

export type CampaignMoneyFormatCurrency = Pick<
  CurrencyDefinition,
  "id" | "name" | "creditsPerUnit" | "sortOrder"
> & Partial<Pick<CurrencyDefinition, "campaignId" | "description">>;

export type CampaignMoneyEntry = CurrencyDefinition & {
  quantity: number;
};

export type CampaignMoneyBreakdown = {
  entries: CampaignMoneyEntry[];
  /** What the coins can't show. It stays in the purse and can be spent. */
  leftover: { credits: number; label: string } | null;
  /** False when the coins are worth more than the purse, or can't be read. */
  balanced: boolean;
  formatted: string;
};

export type CampaignCurrencyHolding = {
  currencyId: number;
  quantity: number;
};

const MAX_DECIMAL_PLACES = 6;

/** Money is kept to six decimals, without a floating-point remainder. */
export function roundCredits(credits: number): number {
  return Math.round(credits * 1_000_000) / 1_000_000;
}

/** Money shared out between people, in whole coins down to the smallest one, or in whole Credits.
 * What can't be shared evenly goes to the first ones, so nothing is lost. */
export function splitMoney(credits: number, people: number, coins: readonly number[]): number[] {
  const scale = 1_000_000;
  const total = Math.round(credits * scale);
  const smallest = Math.round((coins.length ? Math.min(...coins) : 1) * scale);
  const count = Math.floor(total / smallest);
  return Array.from({ length: people }, (_, index) =>
    ((Math.floor(count / people) + (index < count % people ? 1 : 0)) * smallest + (index ? 0 : total - count * smallest)) / scale);
}

function decimalPlaces(value: number): number {
  const text = value.toString().toLowerCase();
  if (text.includes("e-")) {
    const [coefficient, exponentText] = text.split("e-");
    const exponent = Number(exponentText);
    const coefficientDecimals = coefficient?.split(".")[1]?.length ?? 0;
    return Math.min(MAX_DECIMAL_PLACES, exponent + coefficientDecimals);
  }
  return Math.min(MAX_DECIMAL_PLACES, text.split(".")[1]?.length ?? 0);
}

export function moneyNumber(value: number): string {
  return Number.isInteger(value)
    ? String(value)
    : value.toFixed(MAX_DECIMAL_PLACES).replace(/0+$/, "").replace(/\.$/, "");
}

function formatEntries(entries: readonly CampaignMoneyEntry[]): string {
  const used = entries.filter((entry) => entry.quantity > 0);
  if (used.length > 0) {
    return used
      .map((entry) => `${moneyNumber(entry.quantity)} ${entry.name}`)
      .join(", ");
  }
  const smallest = entries[entries.length - 1];
  return smallest ? `0 ${smallest.name}` : "Currency not configured";
}

/** An amount as a number of one coin, with "about" when it isn't exact. */
function coinAmount(credits: number, coin: CurrencyDefinition): string {
  const quantity = roundCredits(credits / coin.creditsPerUnit);
  if (decimalMultiply(quantity, coin.creditsPerUnit) === credits) return `${moneyNumber(quantity)} ${coin.name}`;
  return `${quantity < 0.01 ? "less than 0.01" : `about ${Number(quantity.toFixed(2))}`} ${coin.name}`;
}

function withLeftover(entries: CampaignMoneyEntry[], credits: number): CampaignMoneyBreakdown {
  const leftover = credits > 0 ? { credits, label: coinAmount(credits, entries[entries.length - 1]) } : null;
  return {
    entries,
    leftover,
    balanced: true,
    formatted: leftover ? `${formatEntries(entries)} · ${leftover.label} left over` : formatEntries(entries),
  };
}

export function convertCreditsToDerivedUnits(
  credits: number,
  creditsPerUnit: number,
): number | null {
  if (!Number.isFinite(credits) || credits < 0) return null;
  if (!Number.isFinite(creditsPerUnit) || creditsPerUnit <= 0) return null;
  return credits / creditsPerUnit;
}

export function getCampaignMoneyBreakdown(
  canonicalCredits: number,
  currencySystem: CharacterCampaignRules["currencySystem"],
  currencies: readonly CurrencyDefinition[],
): CampaignMoneyBreakdown {
  if (!Number.isFinite(canonicalCredits) || canonicalCredits < 0) {
    return { entries: [], leftover: null, balanced: false, formatted: "Invalid amount" };
  }
  if (currencySystem === "Credits") {
    const entries = [
      {
        id: 0,
        campaignId: 0,
        name: "Credits",
        description: "Campaign Credits",
        creditsPerUnit: 1,
        sortOrder: 0,
        quantity: canonicalCredits,
      },
    ];
    return withLeftover(entries, 0);
  }

  const validCurrencies = currencies
    .filter(
      (currency) =>
        Number.isFinite(currency.creditsPerUnit) && currency.creditsPerUnit > 0,
    )
    .sort(
      (left, right) =>
        right.creditsPerUnit - left.creditsPerUnit ||
        left.sortOrder - right.sortOrder ||
        left.id - right.id,
    );
  if (validCurrencies.length === 0) {
    return {
      entries: [],
      leftover: null,
      balanced: false,
      formatted: "Currency not configured",
    };
  }

  const precision = Math.max(
    decimalPlaces(canonicalCredits),
    ...validCurrencies.map((currency) => decimalPlaces(currency.creditsPerUnit)),
  );
  const scale = 10 ** precision;
  let remaining = Math.round(canonicalCredits * scale);
  const entries = validCurrencies.map((currency) => {
    const unitValue = Math.round(currency.creditsPerUnit * scale);
    const quantity = unitValue > 0 ? Math.floor(remaining / unitValue) : 0;
    remaining -= quantity * unitValue;
    return { ...currency, quantity };
  });
  return withLeftover(entries, roundCredits(remaining / scale));
}

export function getCanonicalCreditsFromHoldings(
  currencies: readonly CurrencyDefinition[],
  holdings: readonly CampaignCurrencyHolding[],
): number {
  const values = new Map(
    currencies.map((currency) => [currency.id, currency.creditsPerUnit]),
  );
  const total = holdings.reduce((sum, holding) => {
    const unitValue = values.get(holding.currencyId);
    return unitValue === undefined
      ? sum
      : sum + holding.quantity * unitValue;
  }, 0);
  return roundCredits(total);
}

export function getStoredCampaignMoneyBreakdown(
  canonicalCredits: number,
  currencySystem: CharacterCampaignRules["currencySystem"],
  currencies: readonly CurrencyDefinition[],
  holdings: readonly CampaignCurrencyHolding[],
): CampaignMoneyBreakdown {
  if (currencySystem === "Credits") {
    return getCampaignMoneyBreakdown(canonicalCredits, currencySystem, currencies);
  }
  if (holdings.length === 0 && canonicalCredits > 0) {
    return getCampaignMoneyBreakdown(canonicalCredits, currencySystem, currencies);
  }

  const quantities = new Map<number, number>();
  let valid = true;
  for (const holding of holdings) {
    if (
      !Number.isInteger(holding.quantity) ||
      holding.quantity < 0 ||
      quantities.has(holding.currencyId)
    ) {
      valid = false;
      continue;
    }
    quantities.set(holding.currencyId, holding.quantity);
  }
  const validCurrencies = currencies
    .filter(
      (currency) =>
        Number.isFinite(currency.creditsPerUnit) && currency.creditsPerUnit > 0,
    )
    .sort(
      (left, right) =>
        right.creditsPerUnit - left.creditsPerUnit ||
        left.sortOrder - right.sortOrder ||
        left.id - right.id,
    );
  const currencyIds = new Set(validCurrencies.map((currency) => currency.id));
  if ([...quantities.keys()].some((currencyId) => !currencyIds.has(currencyId))) {
    valid = false;
  }
  const entries = validCurrencies.map((currency) => ({
    ...currency,
    quantity: quantities.get(currency.id) ?? 0,
  }));
  if (!valid || !entries.length) {
    return { entries, leftover: null, balanced: false, formatted: "Currency holdings need attention" };
  }
  const unshown = roundCredits(canonicalCredits - getCanonicalCreditsFromHoldings(validCurrencies, holdings));
  return { ...withLeftover(entries, unshown), balanced: unshown >= 0 };
}

/** A purse can hold a little more than the Campaign's coins can show. A G.O.D.
 * who edits the coins changes the purse by that much and keeps the rest. */
export function getPurseAfterCoinEdit(
  canonicalCredits: number,
  currencySystem: CharacterCampaignRules["currencySystem"],
  currencies: readonly CurrencyDefinition[],
  stored: readonly CampaignCurrencyHolding[],
  edited: readonly CampaignCurrencyHolding[],
): number {
  const after = getCanonicalCreditsFromHoldings(currencies, edited);
  if (after === getCanonicalCreditsFromHoldings(currencies, stored)) return canonicalCredits;
  const shown = getStoredCampaignMoneyBreakdown(canonicalCredits, currencySystem, currencies, stored).entries
    .map(({ id, quantity }) => ({ currencyId: id, quantity }));
  const unshown = decimalSubtract(canonicalCredits, getCanonicalCreditsFromHoldings(currencies, shown));
  return decimalAdd(after, unshown);
}

function publicBreakdown(
  canonicalCredits: number,
  currencySystem: CharacterCampaignRules["currencySystem"],
  currencies: readonly CampaignMoneyFormatCurrency[],
): CampaignMoneyBreakdown {
  return getCampaignMoneyBreakdown(
    canonicalCredits,
    currencySystem,
    currencies.map((currency) => ({
      ...currency,
      campaignId: 0,
      description: "",
    })),
  );
}

/** A price or an amount. Part of the smallest coin is written with that coin: "1 Gold, 2.2 Silver". */
export function formatCampaignMoney(
  canonicalCredits: number,
  currencySystem: CharacterCampaignRules["currencySystem"],
  currencies: readonly CampaignMoneyFormatCurrency[],
): string {
  const { entries, leftover, formatted } = publicBreakdown(canonicalCredits, currencySystem, currencies);
  if (!leftover) return formatted;
  const smallest = entries[entries.length - 1];
  const larger = entries.slice(0, -1).filter((entry) => entry.quantity > 0);
  const rest = decimalAdd(decimalMultiply(smallest.quantity, smallest.creditsPerUnit), leftover.credits);
  return [...larger.map((entry) => `${moneyNumber(entry.quantity)} ${entry.name}`), coinAmount(rest, smallest)].join(", ");
}

/** What a purse holds: whole coins, then what is left over. */
export function formatCampaignPurse(...money: Parameters<typeof formatCampaignMoney>): string {
  return publicBreakdown(...money).formatted;
}
