/**
 * Entry point for the MCP server's copy of the calculator. `npm run build:mcp`
 * bundles it into server/mcp/engine.cjs, so both always run the same code.
 */
import { calcTUP } from "../lib/verdictCard/calcTUP.ts";
import { toInputState } from "../lib/verdictCard/toInputState.ts";
import { classifyLifecycle } from "../lib/companyScorecard/lifecycle.ts";
import { fetchEarnings, lookupTicker, setFmpTransport, StockDataError } from "../lib/tickerSearch/api.ts";
import { currencySymbol } from "../lib/currency.ts";
import { compactAmount } from "../lib/utils.ts";
import { FMP, VERDICT } from "../lib/constants.ts";
import type { TickerData, TUPResult } from "../lib/types.ts";

export { calcTUP, toInputState, classifyLifecycle, currencySymbol, compactAmount, VERDICT };

/** Looks a stock up directly on FMP and calculates its payback, as the site would. */
export async function analyzeStock(ticker: string, apiKey: string): Promise<{ data: TickerData; result: TUPResult | null }> {
  setFmpTransport(async endpoint => {
    const res = await fetch(`${FMP}/${endpoint}&apikey=${encodeURIComponent(apiKey)}`);
    if (res.status === 402) throw new StockDataError("Your FMP plan doesn't include the data needed for this stock.");
    return res;
  });
  const symbol = encodeURIComponent(ticker.trim().toUpperCase());
  const data = await lookupTicker(ticker, () => {}, await fetchEarnings(symbol));
  return { data, result: calcTUP(toInputState(data), "standard") };
}
