import { SAFETY_CAP, STD_THRESHOLD, PP_THRESHOLD, DEEP_DISCOUNT_FACTOR, FAIR_PRICE_FACTOR } from "../constants.ts";
import type { InputState, Mode, TUPResult, TUPRow, VerdictKey } from "../types.ts";
import { fadedGrowth, fixedFrictionGrowth, limitFastGrowth, LASTING_GROWTH, type VDRContext } from "../companyScorecard/vdr.ts";

/** What the adjusted price adds to the share price for debt, less cash. */
export function netDebtPerShare(inp: Pick<InputState, "debt" | "cash" | "shares" | "isFinancial">): number {
  return inp.isFinancial ? 0 : (inp.debt - inp.cash) / inp.shares;
}

/** Growth per year over two years, all as fractions. Earnings can't fall by more than all of them. */
export function twoYearRate(y1: number, y2: number): number {
  return Math.sqrt(Math.max(0, 1 + y1) * Math.max(0, 1 + y2)) - 1;
}

/**
 * Core TUP (Time Until Payback) calculation engine.
 *
 * Computes how many years of compounded EPS growth it takes to recover the
 * adjusted share price (enterprise value per share).
 */
export function calcTUP(inp: InputState, mode: Mode, targetPriceOverride?: number): TUPResult | null {
  const {
    marketCap, shares, ttmEPS, forwardEPS,
    historicalGrowth, analystGrowth, fwdGrowthY1, fwdGrowthY2,
    revenuePerShare, targetMargin,
    inceptionGrowth, breakEvenYear, currentPrice, sma200, dividendYield,
    operatingMargin, lifecycleStage, growthOverrides, decayMode,
  } = inp;

  if (!shares || shares <= 0) return null;

  const adjPrice = marketCap / shares + netDebtPerShare(inp);
  const paybackTarget = (targetPriceOverride != null && targetPriceOverride > 0)
    ? targetPriceOverride
    : adjPrice;
  let epsBase: number, threshold: number, startYr: number;
  let grY1: number, grY2: number, grTerminal: number;

  const divBonus = (dividendYield || 0) / 100;

  if (mode === "standard") {
    epsBase   = (ttmEPS + forwardEPS) / 2;
    threshold = STD_THRESHOLD;
    startYr   = 1;

    const histRate = historicalGrowth / 100;
    let fwd1Rate   = fwdGrowthY1 / 100;
    let fwd2Rate   = fwdGrowthY2 != null ? fwdGrowthY2 / 100 : fwd1Rate;

    // Fallback: if baselineEPS <= 0, default all forward components to histCAGR
    if (epsBase <= 0) {
      fwd1Rate = histRate;
      fwd2Rate = histRate;
    }

    // Historical Blended: anchor past CAGR with Y1 forward outlook
    const histBlended = (histRate + fwd1Rate) / 2;

    // Forward Compound CAGR: geometric mean of Y1 and Y2 rates
    const fwdCompoundCAGR = twoYearRate(fwd1Rate, fwd2Rate);

    grTerminal = (histBlended + fwdCompoundCAGR) / 2 + divBonus;
    grY1 = grTerminal;
    grY2 = grTerminal;
  } else {
    epsBase    = revenuePerShare * (targetMargin / 100);
    threshold  = PP_THRESHOLD;
    startYr    = Math.max(1, breakEvenYear || 1);

    const uniformGr = ((inceptionGrowth + analystGrowth) / 2 + (dividendYield || 0)) / 100;
    grY1       = uniformGr;
    grY2       = uniformGr;
    grTerminal = uniformGr;
  }

  const gr = grTerminal;

  // Detect edge cases that make the payback calculation meaningless
  let paybackNote: string | null = null;
  if (paybackTarget === adjPrice && marketCap <= 0) {
    paybackNote = "Market value isn't available for this stock, so payback cannot be calculated.";
  } else if (paybackTarget < 0) {
    paybackNote = "Adjusted share price is negative — cash exceeds enterprise value, so payback cannot be calculated.";
  }

  const fallingKnife = currentPrice > 0 && sma200 > 0 && currentPrice < sma200;

  // Build VDR context for multi-factor lifecycle fade
  const vdrCtx: VDRContext = {
    stage: lifecycleStage,
    operatingMargin,
    dividendYield,
    ttmEPS,
  };

  // Year-by-year accumulation with variable growth rates + lifecycle fade
  const fade = decayMode === "vdr" ? fadedGrowth : fixedFrictionGrowth;
  const accumulate = (limited: boolean) => {
    const rows: TUPRow[] = [];
    let cum = 0, eps = epsBase, payback: number | null = null;
    for (let y = 1; y <= SAFETY_CAP; y++) {
      let yearGr: number;
      if (growthOverrides && growthOverrides[y] !== undefined) yearGr = growthOverrides[y] / 100;
      else if (decayMode === "none") yearGr = grTerminal;
      else if (!limited) yearGr = fade(grTerminal, y, vdrCtx);
      // The limit is on earnings growth, so the dividend yield is added to the part that lasts
      else yearGr = limitFastGrowth(grTerminal - divBonus, y, lasting => fade(lasting + divBonus, y, vdrCtx));

      eps *= Math.max(0, 1 + yearGr); // earnings can shrink to nothing, not flip sign
      const annual = y >= startYr ? eps : 0;
      cum += annual;
      rows.push({ year: y, growthRate: yearGr * 100, annual, cum, remaining: Math.max(0, paybackTarget - cum) });
      if (cum >= paybackTarget && !payback) payback = y;
    }
    return { rows, payback };
  };
  const { rows, payback: limitedPayback } = accumulate(true);
  let payback = limitedPayback;

  const isLimited = decayMode !== "none" && grTerminal - divBonus > LASTING_GROWTH;
  const growthLimit = isLimited ? { paybackWithout: accumulate(false).payback } : null;

  const impliedRev10 = rows.slice(0, 10).reduce((rev, r) => rev * Math.max(0, 1 + r.growthRate / 100), revenuePerShare * shares);
  const tamWarning   = impliedRev10 > 5e12;

  // Override payback to null when calculation is meaningless
  if (paybackNote) payback = null;

  // Fundamental verdict (ignoring technical signal)
  let fundamentalVerdict: VerdictKey;
  if (!payback || payback > SAFETY_CAP) fundamentalVerdict = "avoid";
  else if (payback <= threshold * DEEP_DISCOUNT_FACTOR) fundamentalVerdict = "strong_buy";
  else if (payback <= threshold * FAIR_PRICE_FACTOR)    fundamentalVerdict = "buy";
  else if (payback <= threshold * 1.2)  fundamentalVerdict = "hold";
  else if (payback <= threshold * 1.5)  fundamentalVerdict = "stretched";
  else                                  fundamentalVerdict = "avoid";

  // Apply falling knife: buy math + price below SMA → speculative
  let verdict: VerdictKey;
  if (fallingKnife && (fundamentalVerdict === "strong_buy" || fundamentalVerdict === "buy")) {
    verdict = "spec_buy";
  } else if (fallingKnife) {
    verdict = "avoid";
  } else {
    verdict = fundamentalVerdict;
  }

  return { adjPrice, epsBase, gr, grY1, grY2, grTerminal, threshold, payback, paybackNote, rows, verdict, fallingKnife, tamWarning, growthLimit, startYr, sma200 };
}
