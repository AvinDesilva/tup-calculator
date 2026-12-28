"use strict";

/**
 * Shared formatting for TUP analysis results.
 */

const { VERDICT, currencySymbol, compactAmount } = require("./engine.cjs");

function fmt(n, dec = 2) {
  return n != null ? Number(n).toFixed(dec) : "N/A";
}

/**
 * Format a TUP result into a readable markdown report.
 * @param {object} data - Company/financial data (ticker, companyName, sector, etc.)
 * @param {object} result - Output from calcTUP (verdict, payback, rows, etc.)
 * @returns {string} Formatted markdown string
 */
function formatTUPResult(data, result) {
  const money = (n, dec = 2) => n != null && Number.isFinite(n) ? `${currencySymbol(data.currency || "USD")}${fmt(n, dec)}` : "N/A";
  const total = (n) => n != null ? `${currencySymbol(data.currency || "USD")}${compactAmount(n)}` : "N/A";
  const verdict = result.paybackNote ? "Not Rated"
    : VERDICT[result.verdict].label + (result.verdict === "spec_buy" ? " (Falling Knife)" : "");
  const payback = result.paybackNote ? "N/A" : `${result.payback ?? "30+"} years`;

  const y1Source = data.fwdGrowthSource === "revenue" ? ` (from revenue forecasts${data.forwardEPS < 0 ? ", because a loss is expected this year" : ""})`
    : data.fwdGrowthSource === "past" ? " (from past growth, because there is no usable forecast)" : "";

  const lines = [
    `# TUP Analysis: ${data.companyName} (${data.ticker})`,
    ``,
    `## Verdict: ${verdict}`,
    `**Payback Period: ${payback}**`,
    result.paybackNote ? `Note: ${result.paybackNote}` : null,
    result.fallingKnife ? `Warning: Falling Knife — Price (${money(data.currentPrice)}) is below the 200-day SMA (${money(data.sma200)}). Momentum is negative.` : null,
    data.currencyNote ? `Note: ${data.currencyNote}` : null,
    data.currencyMismatchWarning ? `Warning: ${data.currencyMismatchWarning}` : null,
    ``,
    `## Company Overview`,
    `- Sector: ${data.sector || "Unknown"}`,
    `- Industry: ${data.industry || "Unknown"}`,
    data.exchange ? `- Exchange: ${data.exchange}` : null,
    data.lifecycleStage ? `- Lifecycle Stage: ${data.lifecycleStage.replace(/_/g, " ")}` : null,
    ``,
    `## Key Financials`,
    `- Market Cap: ${total(data.marketCap)}`,
    `- Current Price: ${money(data.currentPrice)}`,
    `- Adjusted Price (${data.isFinancial ? "same as market price: debt and cash are left out for financial companies" : "EV/share"}): ${money(result.adjPrice)}`,
    `- TTM EPS: ${money(data.ttmEPS, 4)}`,
    `- Forward EPS (consensus): ${money(data.forwardEPS, 4)}`,
    `- Blended EPS Base: ${money(result.epsBase, 4)}`,
    `- Debt: ${total(data.debt)}`,
    `- Cash: ${total(data.cash)}`,
    `- Dividend Yield: ${fmt(data.dividendYield)}%`,
    data.operatingMargin != null ? `- Operating Margin: ${fmt(data.operatingMargin)}%` : null,
    ``,
    `## Growth Assumptions`,
    `- Historical EPS Growth (CAGR): ${fmt(data.historicalGrowth5yr ?? data.historicalGrowth)}%`,
    `- Forward Growth Y1: ${fmt(data.fwdGrowthY1)}%${y1Source}`,
    data.fwdGrowthY2 != null ? `- Forward Growth Y2: ${fmt(data.fwdGrowthY2)}%` : null,
    result.epsBase <= 0 ? `- The EPS base is a loss, so past growth is used in place of the forward growth above` : null,
    `- Blended Growth Rate (used in calc): ${fmt(result.gr * 100)}%`,
    result.growthLimit ? `- Growth Limit: earnings growth is held to 30% a year after year 1, because only about 1 in 10 companies keep up more for five years. Without the limit, payback would be ${result.growthLimit.paybackWithout ?? "30+"} years` : null,
    `- Decay Model: Fixed Friction. ${data.lifecycleStage ? "After a hold period set by the lifecycle stage, growth" : "The lifecycle stage is unknown, so there is no hold period: growth"} fades 5 points a year to 3% plus the dividend yield`,
    ``,
    `## Payback Schedule (first 15 years)`,
    `| Year | Growth Rate | Annual EPS | Cumulative | Remaining |`,
    `|------|-------------|------------|------------|-----------|`,
    ...result.rows.slice(0, 15).map(r =>
      `| ${r.year} | ${r.growthRate.toFixed(1)}% | ${money(r.annual)} | ${money(r.cum)} | ${money(r.remaining)} |`
    ),
    ``,
    `## How to Interpret`,
    `- The TUP method calculates how many years of compounded EPS growth it takes to "pay back" the enterprise-value-adjusted share price.`,
    `- A shorter payback period means you're getting more earnings power per dollar invested.`,
    `- The growth rate decays over time, reflecting the reality that high growth eventually moderates.`,
    `- Falling knife detection flags stocks where the price is below the 200-day moving average, suggesting negative momentum even if the math looks good.`,
    ``,
    `*Analysis powered by tupcalculator.org.*`,
  ].filter(l => l !== null);

  return lines.join("\n");
}

module.exports = { formatTUPResult };
