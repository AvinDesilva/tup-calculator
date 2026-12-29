import { Suspense, useState, useMemo, useCallback, useEffect, useRef } from "react";

import { calcTUP } from "./lib/verdictCard/calcTUP.ts";
import { priceTargets } from "./lib/verdictCard/priceTargets.ts";
import { stepGrowth, setGrowth } from "./lib/verdictCard/adjustGrowth.ts";
import type { Mode, TUPResult, GrowthScenario, PriceMode } from "./lib/types.ts";

import { CoinDrop, Deck, Glass, Machine, Paytable, PixelIcon, Screen, useMachineLayout, useReveal } from "./components/Machine";
import { MarqueeTools } from "./components/Marquee";
import { LeverRail, ReelUnit } from "./components/ReelUnit";
import { Home } from "./components/Home";
import { PayoutPanel, VerdictPlate, reelFaces } from "./components/VerdictCard";
import { TABS } from "./components/Results";
import type { Tab } from "./components/Results";
import { DiceFilterBar } from "./components/DiceFilterBar";
import { EarlierPulls, RollProgress, RollTicket } from "./components/RollMessages";
import { TickerSearch } from "./components/TickerSearch";
import { ErrorDisplay } from "./components/primitives";
import { IntegrationGuide, MethodologyPage, ResultScreen, WatchlistPage } from "./lazyParts.ts";
import { useTickerFetch } from "./hooks/useTickerFetch.ts";
import { AuthModal } from "./components/Auth";
import { WatchlistButton } from "./components/Watchlist/WatchlistButton.tsx";
import { SignupPrompt } from "./components/SignupPrompt/SignupPrompt.tsx";
import { CurrencyContext } from "./contexts/CurrencyContext.ts";
import { useAuth } from "./contexts/useAuth.ts";
import { useCoinAccount } from "./hooks/useCoinScore.ts";
import { PartBoundary } from "./components/PartBoundary.tsx";
import { useSearchCount, URL_TICKER } from "./hooks/useSearchCount.ts";
import * as watchlistApi from "./lib/api/watchlist.ts";
import type { WatchlistItem } from "./lib/api/watchlist.ts";

type View = "play" | "manual" | "guide" | "watchlist";

const NO_FILTERS = { marketCap: [], sector: "", exchange: [], indexEtf: "", tupRange: [] };

export default function App() {
  const data = useTickerFetch();
  const {
    ticker, setTicker, loading, error, retryAfter, fetchLog,
    rollingDice, dicePhrase, diceStatus,
    isFilterOpen, setIsFilterOpen, rollFilters, setRollFilters, hasActiveFilters,
    doFetch, rollDice, rollWithFilters, replayDice, cancelDice, resetSearch,
    company, currency, hasSearched,
    inp, setInp,
    growthScenario, setGrowthScenario,
    scenarioValues, hasScenarioData,
  } = data;

  const machine = useMachineLayout();
  const single = machine.layout === "single";
  const { user, isAuthenticated } = useAuth();
  useCoinAccount(user?.id ?? null);
  const { incrementSearchCount, shouldShowPrompt, dismissPrompt } = useSearchCount();

  const [view, setView] = useState<View>("play");
  const [manualPage, setManualPage] = useState<string>();
  const [paytableOpen, setPaytableOpen] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<"login" | "register">("login");
  const [priceMode, setPriceMode] = useState<PriceMode>("adj");
  const [activeTab, setActiveTab] = useState<Tab>("analysis");
  const [tuning, setTuning] = useState(false);
  /** The coin game was asked for: it stays on the glass until its key or the lever ends it. */
  const [playing, setPlaying] = useState(false);
  const [pageOf, setPageOf] = useState<Partial<Record<Tab, string>>>({});
  const [payoutPage, setPayoutPage] = useState("payout");
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const mode: Mode = "standard";
  const result: TUPResult | null = useMemo(
    () => calcTUP(inp, mode, priceMode === "listed" && inp.currentPrice > 0 ? inp.currentPrice : undefined),
    [inp, mode, priceMode],
  );
  const targets = useMemo(() => priceTargets(inp, result, priceMode), [inp, result, priceMode]);

  useEffect(() => {
    if (!tuning) return;
    const timer = setTimeout(() => setTuning(false), 320);
    return () => clearTimeout(timer);
  }, [tuning, activeTab, playing]);

  // Load watchlist when authenticated
  const refreshWatchlist = useCallback(() => {
    if (!isAuthenticated) { setWatchlist([]); return; }
    watchlistApi.getWatchlist().then(setWatchlist).catch(() => {});
  }, [isAuthenticated]);

  useEffect(() => {
    // Sync watchlist from server when auth state changes
    let cancelled = false;
    if (!isAuthenticated) {
      // Clear watchlist in a microtask to avoid sync setState in effect
      Promise.resolve().then(() => { if (!cancelled) setWatchlist([]); });
      return () => { cancelled = true; };
    }
    watchlistApi.getWatchlist()
      .then(items => { if (!cancelled) setWatchlist(items); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [isAuthenticated]);

  const isInWatchlist = useCallback((t: string) => watchlist.some(w => w.ticker === t.toUpperCase()), [watchlist]);

  // Auto-fetch ticker from ?t= URL param on first load
  useEffect(() => {
    if (URL_TICKER) {
      setTicker(URL_TICKER);
      doFetch(URL_TICKER);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The key that changed the view is gone with the old view, so move focus along
  const shownView = useRef(view);
  useEffect(() => {
    if (shownView.current === view) return;
    shownView.current = view;
    document.getElementById("main-content")?.focus({ preventScroll: true });
  }, [view]);

  const openSignIn = useCallback(() => { setAuthModalTab("login"); setShowAuthModal(true); }, []);
  const openRegister = useCallback(() => { setAuthModalTab("register"); setShowAuthModal(true); }, []);
  const closeAuth = useCallback(() => setShowAuthModal(false), []);

  const openView = (next: View, page?: string) => {
    setManualPage(page);
    setIsFilterOpen(false);
    setView(next);
  };
  const backToPlay = () => setView("play");

  const handleFetch = (sym?: string) => {
    setView("play");
    setPlaying(false);
    setPriceMode("adj");
    setActiveTab("analysis");
    setPageOf({});
    setIsFilterOpen(false);
    doFetch(sym);
    incrementSearchCount();
  };
  const playTicker = (sym: string) => { setTicker(sym); handleFetch(sym); };

  const startRoll = (roll: () => Promise<void>) => {
    setPlaying(false);
    setPriceMode("adj");
    setIsFilterOpen(false);
    setPaytableOpen(false);
    roll();
  };

  const handleGrowthStep = useCallback((d: number) => {
    setGrowthScenario("base");
    setInp(p => stepGrowth(p, d));
  }, [setGrowthScenario, setInp]);

  const handleGrowthSet = useCallback((val: number) => {
    setGrowthScenario("base");
    setInp(p => setGrowth(p, val));
  }, [setGrowthScenario, setInp]);

  const onScenarioChange = useCallback((s: GrowthScenario) => {
    setGrowthScenario(s);
    setInp(p => {
      const v = scenarioValues[s];
      return { ...p, fwdGrowthY1: v.y1, fwdGrowthY2: v.y2, fwdCAGR: v.cagr, growthOverrides: {} };
    });
  }, [setGrowthScenario, setInp, scenarioValues]);

  const toggleWatchlist = () => {
    if (!isAuthenticated) { openSignIn(); return; }
    if (isInWatchlist(ticker)) {
      watchlistApi.removeFromWatchlist(ticker).then(refreshWatchlist).catch(() => {});
      return;
    }
    watchlistApi.addToWatchlist({
      ticker,
      companyName: company,
      paybackYears: result?.payback ?? null,
      verdict: result && !result.paybackNote ? result.verdict : null,
      sma200Cleared: inp.currentPrice > inp.sma200,
      currentPrice: inp.currentPrice,
      currency,
      sma200: inp.sma200,
      adjPrice: result?.adjPrice ?? null,
      growthRate: result?.gr ?? null,
      epsBase: result?.epsBase ?? null,
    }).then(refreshWatchlist).catch(() => {});
  };

  const openWatchlist = () => isAuthenticated ? openView("watchlist") : openSignIn();

  const ticketUp = diceStatus != null && (diceStatus.kind === "paused" || diceStatus.kind === "exhausted" || diceStatus.kind === "empty");
  const toggleGame = () => {
    const on = !(playing && view === "play");
    setPlaying(on);
    setTuning(true);
    if (!on) return;
    setView("play");
    setIsFilterOpen(false);
    if (ticketUp) cancelDice();
  };

  const marquee = (middle: React.ReactNode) => (
    <>
      <button type="button" className="brand" onClick={() => { resetSearch(); setPlaying(false); setView("play"); }} aria-label="TUP Calculator, back to the start">TUP</button>
      {middle}
      <MarqueeTools playing={playing && view === "play"} onToggleGame={toggleGame} onShowGuide={() => openView("guide")} onShowManual={() => openView("manual")} onSignIn={openSignIn} onWatchlist={openWatchlist} />
    </>
  );
  const sign = (text: string) => marquee(<span className="brand-long">{text}</span>);

  const notLoaded = (
    <div className="ticket" role="alert">
      <PixelIcon name="warning" size={36} color="var(--amber)" />
      <h2 className="title">This part didn&apos;t load</h2>
      <p className="prose">Check your connection, then try again.</p>
      <button type="button" className="key" data-tone="go" onClick={() => window.location.reload()}>Try again</button>
    </div>
  );

  const spinning = loading || rollingDice;
  const found = hasSearched && company !== "" && !spinning && result != null;
  const reveal = useReveal(found, !single);

  const play = () => {
    // Without a company there are no figures to show, only the error
    const landed = found ? result : null;
    // The glass comes on with the first number, while the other reels still turn
    const shown = reveal === "landing" ? null : landed;
    const figures = reveal === "landing" || reveal === "glass" ? null : landed;

    const reels = <ReelUnit faces={reelFaces(hasSearched ? landed : null)} spinning={spinning} />;
    const lever = (
      <LeverRail
        loading={loading}
        pulling={rollingDice}
        onPull={() => startRoll(rollDice)}
        onStop={cancelDice}
        oddsOpen={isFilterOpen}
        onToggleOdds={() => setIsFilterOpen(o => !o)}
        hasFilters={hasActiveFilters}
      />
    );

    const heading = <h1 className="sr-only">{company ? `${company}: time until payback` : "TUP Calculator: time until payback"}</h1>;
    const errorPlate = error && !spinning && (
      <div className="verdict"><PixelIcon name="warning" size={24} color="var(--bad)" /><div className="verdict-text"><ErrorDisplay error={error} retryAfter={retryAfter} /></div></div>
    );
    const progressPlate = spinning && (
      <div className="verdict"><div className="verdict-text">
        {rollingDice
          ? <RollProgress phrase={dicePhrase} stats={diceStatus?.kind === "rolling" ? diceStatus.stats : null} />
          : <><div className="verdict-name" style={{ color: "var(--amber)" }}>Reading the books</div><div className="verdict-sub">Fetching {ticker}</div></>}
      </div></div>
    );

    const verdictPlate = landed && (
      <div className="verdict">
        <VerdictPlate result={landed} companyName={company} />
        <WatchlistButton ticker={ticker} isInWatchlist={isInWatchlist(ticker)} isAuthenticated={isAuthenticated} onToggle={toggleWatchlist} />
      </div>
    );

    // Slides over whatever the glass was showing
    const sheet = isFilterOpen ? (
      <DiceFilterBar activeFilters={rollFilters} onApply={setRollFilters} onReset={() => setRollFilters(NO_FILTERS)} onClose={() => setIsFilterOpen(false)} />
    ) : ticketUp ? (
      <RollTicket
        status={diceStatus}
        ranges={rollFilters.tupRange}
        onKeepLooking={() => startRoll(rollDice)}
        onReplay={() => startRoll(replayDice)}
        onSuggestion={f => startRoll(() => rollWithFilters(f))}
        onClose={cancelDice}
      />
    ) : null;

    const coins = <Glass label={spinning ? "Looking for a stock" : "Coin game"} fill><CoinDrop caption={loading ? fetchLog[fetchLog.length - 1] : undefined} free={playing && !spinning} /></Glass>;

    if (!hasSearched) {
      const search = <Home ticker={ticker} onTickerChange={setTicker} onSelect={playTicker} onSubmit={() => handleFetch()} />;
      const paytable = <Glass label="Paytable"><Paytable /></Glass>;
      const paytableShown = !sheet && !playing && (!single || paytableOpen);
      return (
        <Machine
          {...machine}
          lever={lever}
          busy={rollingDice}
          tuning={tuning}
          plates={[progressPlate, errorPlate].filter(Boolean).length}
          marquee={sign("Time until payback")}
          main={<>{heading}{reels}{progressPlate}{errorPlate}{!single && search}</>}
          wing={sheet ?? (spinning || playing ? coins : paytableShown ? paytable : search)}
          deck={
            <Deck label="Machine" buttons={[
              { id: "odds", label: "Odds", icon: "filter", pressed: isFilterOpen, onPress: () => setIsFilterOpen(o => !o) },
              { id: "pays", label: "Pays", icon: "coin", pressed: paytableShown, onPress: () => { setPaytableOpen(o => sheet || playing ? true : !o); setPlaying(false); setIsFilterOpen(false); if (ticketUp) cancelDice(); } },
              rollingDice
                ? { id: "pull", label: "Stop", icon: "close", tone: "hot", onPress: cancelDice }
                : { id: "pull", label: "Pull", icon: "cherry", tone: "hot", onPress: () => startRoll(rollDice) },
              { id: "manual", label: "Manual", icon: "book", onPress: () => openView("manual") },
              { id: "watchlist", label: "Saved", icon: "star", onPress: openWatchlist },
            ]} />
          }
        />
      );
    }

    const payout = (show: "all" | "controls" | "signals") => landed && (
      <PayoutPanel
        show={show}
        result={landed}
        currentPrice={inp.currentPrice}
        targets={targets}
        onGrowthStep={handleGrowthStep}
        onGrowthSet={handleGrowthSet}
        growthScenario={growthScenario}
        onScenarioChange={onScenarioChange}
        hasScenarioData={hasScenarioData}
        priceMode={priceMode}
        onPriceModeChange={setPriceMode}
      />
    );
    const earlier = diceStatus?.kind === "match" && <EarlierPulls recent={diceStatus.recent} onRevisit={playTicker} />;
    const disclaimer = <p className="fine">For educational purposes only, not financial advice.</p>;

    const payoutPages = single && machine.lofty ? [
      { id: "payout", label: "Payout", content: <div className="stack">{payout("all")}{earlier}{disclaimer}</div> },
    ] : [
      { id: "payout", label: "Payout", content: <div className="stack">{payout("controls")}{earlier}</div> },
      { id: "signals", label: "Signals", content: <div className="stack">{payout("signals")}{disclaimer}</div> },
    ];
    const page = pageOf[activeTab] ?? "";
    const onPayout = activeTab === "analysis" && (page === "payout" || page === "signals");

    const dark = <Glass label="Loading" fill><div className="switched-off" /></Glass>;
    const waiting = spinning ? coins : landed ? dark : (
      <Glass label="No result">
        <div className="ticket">
          <PixelIcon name="question" size={36} color="var(--amber)" />
          <h2 className="title">Nothing on the reels</h2>
          <p className="prose">Check the ticker and try again, or pull the lever for a random stock.</p>
        </div>
      </Glass>
    );

    return (
      <Machine
        {...machine}
        lever={lever}
        busy={spinning}
        reveal={reveal}
        tuning={tuning}
        plates={[progressPlate, errorPlate, verdictPlate].filter(Boolean).length}
        compact={single && landed != null && !sheet && !onPayout}
        marquee={marquee(<TickerSearch value={ticker} onChange={setTicker} onSelect={playTicker} onSubmit={() => handleFetch()} placeholder="Ticker" />)}
        main={
          <>
            {heading}
            {reels}
            {progressPlate}
            {errorPlate}
            {verdictPlate}
            {!single && figures && (machine.short || machine.cramped
              ? <Screen title="Payout" pages={payoutPages} page={payoutPage} onPageChange={setPayoutPage} />
              : <Glass label="Payout"><div className="stack">{payout("all")}{earlier}{disclaimer}</div></Glass>)}
            {!single && !figures && <Glass label="Paytable"><Paytable /></Glass>}
          </>
        }
        wing={sheet ?? (playing ? coins : shown ? (
          <PartBoundary key={company} fallback={<Glass label="Not loaded">{notLoaded}</Glass>}><Suspense fallback={dark}><ResultScreen
            data={data}
            result={shown}
            tab={activeTab}
            page={page}
            onPageChange={next => setPageOf(p => ({ ...p, [activeTab]: next }))}
            payoutPages={single ? payoutPages : undefined}
            roomy={!single && !machine.cramped}
            wheelBeside={machine.layout === "tall"}
            onScenarioChange={onScenarioChange}
            onShowGrowthLimit={() => openView("manual", "growth-limit")}
          /></Suspense></PartBoundary>
        ) : waiting)}
        deck={
          <Deck label="Results" buttons={TABS.map(t => ({
            id: t.id, label: t.label, icon: t.id,
            // Lit through a spin too: a press then picks the page the next stock opens on
            disabled: !spinning && !landed,
            pressed: (spinning || landed != null) && !sheet && !playing && activeTab === t.id,
            onPress: () => { if (shown && (sheet || playing || activeTab !== t.id)) setTuning(true); setActiveTab(t.id); setPlaying(false); setIsFilterOpen(false); if (ticketUp) cancelDice(); },
          }))} />
        }
      />
    );
  };

  return (
    <CurrencyContext value={currency}>
      <div className="sr-only" role="status">
        {loading ? "Loading stock data..." : ""}
        {result && company && !loading ? `${company}: ${result.paybackNote ? "N/A — unable to calculate payback" : `${result.payback || "30+"} year payback`}` : ""}
      </div>

      {view === "play" && play()}
      <PartBoundary key={view} fallback={
        <Machine {...machine} marquee={sign("Out of order")} main={<Glass label="Not loaded">{notLoaded}</Glass>}
          deck={<Deck label="Machine" buttons={[{ id: "back", label: "Back", icon: "left", onPress: backToPlay }]} />} />
      }>
      <Suspense fallback={<div className="wall" />}>
      {view === "manual" && <MethodologyPage key={manualPage} machine={machine} marquee={sign("Manual")} openAt={manualPage} onBack={backToPlay} />}
      {view === "guide" && <IntegrationGuide machine={machine} marquee={sign("AI guide")} onBack={backToPlay} />}
      {view === "watchlist" && (
        <WatchlistPage
          machine={machine}
          marquee={sign("Watchlist")}
          items={watchlist}
          onBack={backToPlay}
          onSelectTicker={playTicker}
          onRemove={t => { watchlistApi.removeFromWatchlist(t).then(refreshWatchlist).catch(() => {}); }}
        />
      )}
      </Suspense>
      </PartBoundary>

      <AuthModal isOpen={showAuthModal} onClose={closeAuth} initialTab={authModalTab} />
      {shouldShowPrompt && <SignupPrompt onCreateAccount={openRegister} onDismiss={dismissPrompt} />}
    </CurrencyContext>
  );
}
