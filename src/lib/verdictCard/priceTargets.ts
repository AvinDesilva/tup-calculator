import { DEEP_DISCOUNT_FACTOR, FAIR_PRICE_FACTOR } from "../constants.ts";
import type { InputState, PriceMode, TUPResult } from "../types.ts";
import { netDebtPerShare } from "./calcTUP.ts";

export interface PriceTargets {
  deepDiscount: number | null;
  fairPrice: number | null;
}

/**
 * Highest share prices that still earn the "Deeply Discounted" and "Fairly
 * Priced" verdicts. Both are quoted share prices, comparable with the current
 * price: in adjusted mode the company's net debt has already been taken off.
 */
export function priceTargets(inp: InputState, result: TUPResult | null, priceMode: PriceMode): PriceTargets {
  if (!result || result.epsBase <= 0) return { deepDiscount: null, fairPrice: null };
  const netDebt = priceMode === "listed" ? 0 : netDebtPerShare(inp);
  const highestPrice = (factor: number) => {
    const years = Math.floor(result.threshold * factor);
    const price = result.rows[years - 1].cum - netDebt;
    return price > 0 ? price : null;
  };
  return { deepDiscount: highestPrice(DEEP_DISCOUNT_FACTOR), fairPrice: highestPrice(FAIR_PRICE_FACTOR) };
}
