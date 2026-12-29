import { useMemo, useState } from "react";
import type { UseTickerFetchReturn } from "../../hooks/useTickerFetch.types.ts";
import { computeMetricContexts } from "../../lib/guruRadar/metricHistory.ts";
import type { GrowthScenario, TUPResult } from "../../lib/types.ts";
import { Backtesting } from "../Backtesting";
import { CompanyScorecard } from "../CompanyScorecard";
import { EnterpriseValue, EpsTrend, GrowthAssumptions, TechnicalValidation, YearByYearBreakdown } from "../DataSections";
import { InsiderTradingTable } from "../InsiderTradingTable";
import { Screen } from "../Machine";
import type { ScreenPage } from "../Machine";
import { GuruScores, MetricsPanel } from "../Metrics";
import { PriceProjectionGraph } from "../PriceProjectionGraph";
import { SectionLabel } from "../primitives";
import type { Tab } from "./tabs.ts";
import { TABS } from "./tabs.ts";

interface ResultScreenProps {
  data: UseTickerFetchReturn;
  result: TUPResult;
  tab: Tab;
  /** Remembered per tab, so it survives switching tabs and unfolding the phone. */
  page: string;
  onPageChange: (page: string) => void;
  /** The payout panel, when the closed machine has nowhere else to put it. */
  payoutPages?: ScreenPage[];
  /** Room for the metric wheel and its explanation side by side. */
  roomy: boolean;
  /** Room beside the wheel for the explanation, but not for its history too. */
  wheelBeside: boolean;
  onScenarioChange: (s: GrowthScenario) => void;
  onShowGrowthLimit: () => void;
}

/** The big glass: everything about one company, by tab and page. */
export function ResultScreen({ data, result, tab, page, onPageChange, payoutPages, roomy, wheelBeside, onScenarioChange, onShowGrowthLimit }: ResultScreenProps) {
  const {
    ticker, company, currency, fxRates, currencyNote, currencyMismatchWarning, valuation, scorecard, guruData, priceHistory,
    inp, setInp, growthPeriod, setGrowthPeriod, growthScenario, growthValues, growthYears, scenarioValues, rollingDice,
  } = data;
  const [metricStep, setMetricStep] = useState(0);

  const contexts = useMemo(() => computeMetricContexts({
    incomeHistory: scorecard.incomeHistory,
    cashFlowHistory: scorecard.cashFlows,
    balanceSheetHistory: scorecard.balanceSheetHistory,
    priceHistory,
    epsGrowthHistory: scorecard.epsGrowthHistory,
    shares: inp.shares,
  }), [scorecard, priceHistory, inp.shares]);

  const changePeriod = (p: "5yr" | "10yr") => {
    if (p === "10yr" && growthYears.long <= growthYears.short) return;
    setGrowthPeriod(p);
    setInp(prev => ({ ...prev, historicalGrowth: p === "5yr" ? growthValues.g5 : growthValues.g10, growthOverrides: {} }));
  };

  if (tab === "backtest") {
    return (
      <Backtesting
        ticker={ticker}
        incomeHistory={scorecard.incomeHistory}
        balanceSheetHistory={scorecard.balanceSheetHistory}
        priceHistory={priceHistory}
        shares={inp.shares}
        isFinancial={inp.isFinancial}
        currency={currency}
        fxRates={fxRates}
        roomy={roomy}
        page={page}
        onPageChange={onPageChange}
      />
    );
  }

  const metrics = (show: "both" | "wheel" | "card") => guruData && (
    <MetricsPanel guruData={guruData} contexts={contexts} step={metricStep} onStep={setMetricStep} show={show} />
  );

  const pages: Record<Exclude<Tab, "backtest">, () => ScreenPage[]> = {
    analysis: () => [
      ...(payoutPages ?? []),
      {
        id: "graph", label: "Graph", fill: true, content: (
          <PriceProjectionGraph
            priceHistory={priceHistory}
            currentPrice={inp.currentPrice}
            ticker={ticker}
            forwardEPS={inp.forwardEPS}
            scenarioValues={scenarioValues}
            growthScenario={growthScenario}
            result={result}
            sma200={inp.sma200}
            rollingDice={rollingDice}
            onScenarioChange={onScenarioChange}
            lifecycleStage={inp.lifecycleStage}
            dividendYield={inp.dividendYield}
          />
        ),
      },
      {
        id: "years", label: payoutPages ? "Years" : "Year by year", fill: true, content: (
          <YearByYearBreakdown
            decayMode={inp.decayMode}
            onDecayModeToggle={mode => setInp(p => ({ ...p, decayMode: p.decayMode === mode ? "none" : mode }))}
            result={result}
            growthOverrides={inp.growthOverrides}
            onShowGrowthLimit={onShowGrowthLimit}
            onGrowthChange={(year, val) => setInp(p => {
              const overrides = { ...p.growthOverrides };
              for (let y = year; y <= 30; y++) overrides[y] = val;
              return { ...p, growthOverrides: overrides };
            })}
          />
        ),
      },
    ],
    logic: () => [
      {
        id: "value", label: "Value", content: (
          <div className="stack">
            <EnterpriseValue inp={inp} company={company} currencyNote={currencyNote} currencyMismatchWarning={currencyMismatchWarning} />
            <TechnicalValidation inp={inp} />
          </div>
        ),
      },
      { id: "growth", label: "Growth", content: <GrowthAssumptions inp={inp} growthPeriod={growthPeriod} growthYears={growthYears} onGrowthPeriodChange={changePeriod} /> },
      ...(scorecard.epsGrowthHistory.length > 0 ? [{
        id: "trend", label: "Trend", fill: true,
        content: <EpsTrend history={scorecard.epsGrowthHistory} period={growthPeriod} years={growthYears} onPeriodChange={changePeriod} />,
      }] : []),
    ],
    metrics: () => guruData ? [
      { id: "wheel", label: roomy ? "Metrics" : "Wheel", fill: true, content: metrics(roomy || wheelBeside ? "both" : "wheel") },
      ...(roomy ? [] : [{ id: "metric", label: "Metric", fill: true, content: metrics("card") }]),
      { id: "gurus", label: "Gurus", content: <GuruScores key={ticker} guruData={guruData} /> },
    ] : [
      { id: "none", label: "Metrics", content: <p className="prose">Not enough data to score this company.</p> },
    ],
    profile: () => [
      {
        id: "about", label: "About", content: (
          <div className="stack">
            <SectionLabel title={company} />
            {scorecard.description && <p className="prose">{scorecard.description}</p>}
            <p className="fine">Data via Financial Modeling Prep API. For educational purposes only, not financial advice.</p>
          </div>
        ),
      },
      { id: "stage", label: "Stage", fill: true, content: <CompanyScorecard incomeHistory={scorecard.incomeHistory} dividendYield={inp.dividendYield} /> },
      {
        id: "insiders", label: "Insiders", fill: true,
        content: <InsiderTradingTable data={valuation.insiderTrading} loading={valuation.insiderTradingLoading} fetchedAt={valuation.insiderTradingFetchedAt} />,
      },
    ],
  };

  return <Screen title={TABS.find(t => t.id === tab)!.label} pages={pages[tab]()} page={page} onPageChange={onPageChange} />;
}
