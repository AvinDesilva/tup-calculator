import { useState } from "react";
import { useBacktestData } from "../../hooks/useBacktestData.ts";
import type { FMPIncomeStatement, FMPBalanceSheet, HistoricalPricePoint } from "../../lib/types.ts";
import { Glass, PixelIcon, Screen, Stepper } from "../Machine";
import { BacktestSummaryBar } from "./BacktestSummary.tsx";
import { BacktestTable, BacktestYear } from "./BacktestTable.tsx";

interface BacktestingProps {
  ticker: string;
  incomeHistory: FMPIncomeStatement[];
  balanceSheetHistory: FMPBalanceSheet[];
  priceHistory: HistoricalPricePoint[];
  shares: number;
  isFinancial?: boolean;
  currency: string;
  fxRates: Record<string, number>;
  /** Room for the summary and the table on one page. */
  roomy: boolean;
  page: string;
  onPageChange: (page: string) => void;
}

const STAGE_LABELS: Record<string, string> = {
  idle:      "Warming up...",
  fetching:  "Loading benchmark data...",
  computing: "Computing historical signals...",
};

/** How the verdict would have looked in past years, and what happened next. */
export function Backtesting({ ticker, incomeHistory, balanceSheetHistory, priceHistory, shares, isFinancial, currency, fxRates, roomy, page, onPageChange }: BacktestingProps) {
  const { stage, rows, summary, error, spyUnavailable } = useBacktestData({
    ticker, enabled: true, incomeHistory, balanceSheetHistory, priceHistory, shares, isFinancial, currency, fxRates,
  });
  const [openYear, setOpenYear] = useState<number | null>(null);
  const yearIndex = rows.findIndex(r => r.snapshot.year === openYear);

  if (stage !== "done" || error || !summary || rows.length === 0) {
    const message = stage in STAGE_LABELS ? STAGE_LABELS[stage] : error || "No past years to test for this company.";
    return (
      <section className="screen" aria-label="Backtest">
        <Glass label="Backtest"><div className="ticket" role="status"><PixelIcon name="backtest" size={36} color="var(--amber)" /><p className="prose">{message}</p></div></Glass>
      </section>
    );
  }

  const summaryBar = (
    <>
      <p className="prose">
        Shows what the entry price implied about earnings power at each historical fiscal year-end,
        and whether the growth assumption built into that price actually materialised.
      </p>
      <BacktestSummaryBar summary={summary} spyUnavailable={spyUnavailable} />
      {spyUnavailable && <p className="fine">S&amp;P 500 data unavailable</p>}
    </>
  );
  const table = <BacktestTable rows={rows} spyUnavailable={spyUnavailable} onOpenYear={year => setOpenYear(year)} />;
  const yearDetail = yearIndex >= 0 && (
    <div className="stack">
      <button type="button" className="key" onClick={() => setOpenYear(null)}><PixelIcon name="left" />All years</button>
      <Stepper unit="year" index={yearIndex} count={rows.length} onChange={i => setOpenYear(rows[i].snapshot.year)}>Bought in {rows[yearIndex].snapshot.year}</Stepper>
      <BacktestYear row={rows[yearIndex]} spyUnavailable={spyUnavailable} />
    </div>
  );

  return (
    <Screen
      title="Backtest"
      page={page}
      onPageChange={p => { setOpenYear(null); onPageChange(p); }}
      pages={[
        ...(roomy ? [
          { id: "results", label: "Results", fill: !yearDetail, content: yearDetail || <>{summaryBar}{table}</> },
        ] : [
          { id: "results", label: "Results", content: <div className="stack">{summaryBar}</div> },
          { id: "years", label: "Years", fill: !yearDetail, content: yearDetail || table },
        ]),
        {
          id: "notes", label: "Notes", content: (
            <div className="stack">
              <h3 className="subhead">Hindsight Limitation</h3>
              <p className="prose">
                This is a decomposition, not a prospective signal test. Historical analyst consensus estimates
                are unavailable from FMP, so actual next-year EPS growth is used as the forward estimate —
                meaning every valuation label was computed with perfect knowledge of future earnings.
                A real-time signal would have used analyst projections available at the time, which may have
                been wrong. <strong>Earnings Accuracy</strong> shows whether the growth
                rate used held over the following 3 years. It benefits from the same hindsight, so read it as a best case.
                {!spyUnavailable && " Alpha = stock return minus SPY return over the same window."}
                {" "}Dividend yield is set to 0% for all historical snapshots.
                {" "}† = balance sheet unavailable, enterprise value estimated from market cap only.
              </p>
            </div>
          ),
        },
      ]}
    />
  );
}
