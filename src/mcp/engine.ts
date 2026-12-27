/**
 * Entry point for the MCP server's copy of the calculator. `npm run build:mcp`
 * bundles it into server/mcp/engine.cjs, so both always run the same code.
 */
import { calcTUP } from "../lib/verdictCard/calcTUP.ts";
import { toInputState } from "../lib/verdictCard/toInputState.ts";
import { classifyLifecycle } from "../lib/companyScorecard/lifecycle.ts";
import { lookupTicker, setFmpTransport, StockDataError } from "../lib/tickerSearch/api.ts";
import { currencySymbol } from "../lib/currency.ts";
import { compactAmount } from "../lib/utils.ts";
import { FMP, VERDICT } from "../lib/constants.ts";
import type { LifecycleStage, TickerData, TUPResult } from "../lib/types.ts";

export { calcTUP, toInputState, currencySymbol, compactAmount, VERDICT };

/** The site's lifecycle rule, given rates in % rather than full accounts. Null unless both growth and margin are known. */
export function lifecycleFromRates(d: { revenueGrowth?: number; operatingMargin?: number; ttmEPS: number; dividendYield: number }): LifecycleStage | null {
  if (d.revenueGrowth == null || d.operatingMargin == null) return null;
  const revenue = 100 + d.revenueGrowth;
  return classifyLifecycle({
    revenueHistory: [revenue, 100],
    netIncome: d.ttmEPS,
    operatingIncome: revenue * d.operatingMargin / 100,
    dividendYield: d.dividendYield,
  });
}

/** Looks a stock up directly on FMP and calculates its payback, as the site would. */
export async function analyzeStock(ticker: string, apiKey: string): Promise<{ data: TickerData; result: TUPResult | null }> {
  setFmpTransport(async endpoint => {
    const res = await fetch(`${FMP}/${endpoint}&apikey=${encodeURIComponent(apiKey)}`);
    if (res.status === 402) throw new StockDataError("Your FMP plan doesn't include the data needed for this stock.");
    return res;
  });
  const data = await lookupTicker(ticker, () => {}, { paybackOnly: true });
  return { data, result: calcTUP(toInputState(data), "standard") };
}
