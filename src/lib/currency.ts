import { EXCHANGE_CCY, FALLBACK_FX } from "./constants.ts";

// Some exchanges quote prices in a hundredth of the currency the company's
// market cap and accounts use: London in pence, Johannesburg in cents.
const MINOR_UNITS: Record<string, string> = { GBp: "GBP", GBX: "GBP", ZAc: "ZAR", ZAX: "ZAR", ILA: "ILS", ILX: "ILS" };

export interface ListingCurrency {
  /** ISO code all displayed amounts are in. */
  code: string;
  /** Multiply a quoted price by this to get an amount in `code`. */
  priceUnit: number;
}

export function listingCurrency(profileCurrency: string | undefined, exchange: string): ListingCurrency {
  const quoted = profileCurrency || EXCHANGE_CCY[exchange] || "USD";
  const major = MINOR_UNITS[quoted];
  return major ? { code: major, priceUnit: 0.01 } : { code: quoted.toUpperCase(), priceUnit: 1 };
}

/** Approximate rate for when live FX is unavailable; null if a currency is unknown. */
export function fallbackRate(from: string, to: string): number | null {
  const usd = (ccy: string) => ccy === "USD" ? 1 : FALLBACK_FX[`${ccy}USD`] ?? null;
  const a = usd(from), b = usd(to);
  return a != null && b != null ? a / b : null;
}

/** Reporting currency → multiplier into the currency a stock is priced in. */
export type FxRates = Record<string, number>;

const NOT_MONEY = /shares|shsout|year|ratio|analysts/i;

/**
 * Converts every monetary figure in financial statements or estimates, leaving
 * share counts and the like alone. Each row uses its own reported currency;
 * rows without one are in `defaultCurrency`. Rows with no known rate are
 * dropped, because mixing currencies would corrupt growth rates.
 */
export function convertStatements<T extends object>(
  rows: T[] | null | undefined, rates: FxRates, defaultCurrency: string,
): T[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap(row => {
    const rate = rates[(row as { reportedCurrency?: string }).reportedCurrency || defaultCurrency];
    if (rate == null) return [];
    if (rate === 1) return [row];
    return [Object.fromEntries(
      Object.entries(row).map(([k, v]) => [k, typeof v === "number" && !NOT_MONEY.test(k) ? v * rate : v])
    ) as T];
  });
}

/** "$", "£", "CA$"… or the code itself ("DKK ") for currencies without a symbol. */
export function currencySymbol(code: string): string {
  try {
    const parts = new Intl.NumberFormat("en-US", { style: "currency", currency: code }).formatToParts(0);
    const symbol = parts.find(p => p.type === "currency")?.value ?? code;
    return /^[A-Z]{3}$/.test(symbol) ? `${symbol} ` : symbol;
  } catch {
    return `${code} `;
  }
}

/**
 * Price of a saved stock. Items saved before currencies were recorded are USD
 * for US tickers; for foreign ones (SHEL.L) the currency is unknown, so none is shown.
 */
export function watchlistPrice(price: number, currency: string | null, ticker: string): string {
  const code = currency ?? (/\.[A-Z]{1,3}$/.test(ticker) && !/\.[AB]$/.test(ticker) ? null : "USD");
  return `${code ? currencySymbol(code) : ""}${price.toFixed(2)}`;
}
