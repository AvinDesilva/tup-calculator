import { createContext, useContext } from "react";
import { currencySymbol } from "../lib/currency.ts";
import { f, compactAmount } from "../lib/utils.ts";

/** Currency code of the stock on screen. */
export const CurrencyContext = createContext("USD");

/** Formatters for amounts in the currency of the stock on screen. */
export function useMoney() {
  const symbol = currencySymbol(useContext(CurrencyContext));
  return {
    symbol,
    // Penny stocks need the extra digits to show anything but 0.00
    money: (n: number | null | undefined, digits = n && Math.abs(n) < 0.1 ? 4 : 2) => `${symbol}${f(n, digits)}`,
    bigMoney: (n: number) => `${symbol}${compactAmount(n)}`,
  };
}
