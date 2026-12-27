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

const NOT_MONEY = /shares|shsout|year|ratio/i;

/** Converts every monetary figure in a financial statement, leaving share counts and years alone. */
export function convertStatement<T extends object>(row: T, rate: number): T {
  if (rate === 1) return row;
  return Object.fromEntries(
    Object.entries(row).map(([k, v]) => [k, typeof v === "number" && !NOT_MONEY.test(k) ? v * rate : v])
  ) as T;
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
