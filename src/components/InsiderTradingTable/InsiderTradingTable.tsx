import { useState, useMemo } from "react";
import { C } from "../../lib/theme.ts";
import { PixelIcon, Stepper, useRowsThatFit } from "../Machine";
import type { InsiderTradingData, InsiderTrade } from "../../lib/insiderTrading/types.ts";

export interface InsiderTradingTableProps {
  data: InsiderTradingData | null;
  loading: boolean;
  fetchedAt: number; // ms timestamp from async fetch callback — not Date.now() in render
}

// C-suite roles that get highlighted in the table
const HIGH_SIGNAL_ROLES = new Set(["CEO", "CFO", "COO", "CTO", "President"]);

function formatDate(dateStr: string): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr.slice(0, 10);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "2-digit" })
    .replace(" ", "\u00a0"); // a narrow table may break it before the year only
}

function formatValue(val: number): string {
  if (val >= 1_000_000) return `$${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `$${(val / 1_000).toFixed(0)}K`;
  return `$${val.toFixed(0)}`;
}

function formatShares(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return String(n);
}

const ROLE_ABBREV: Record<string, string> = {
  "chief executive officer": "CEO",
  "chief financial officer": "CFO",
  "chief operating officer": "COO",
  "chief technology officer": "CTO",
  "chief information officer": "CIO",
  "chief marketing officer": "CMO",
  "chief legal officer": "CLO",
  "chief product officer": "CPO",
  "chief revenue officer": "CRO",
  "chief people officer": "CPO",
  "principal accounting officer": "PAO",
  "general counsel": "GC",
  "senior vice president": "SVP",
  "executive vice president": "EVP",
  "vice president": "VP",
  "ten percent owner": "10%",
  "president": "Pres",
};

function abbreviateRole(raw: string): string {
  if (!raw) return "—";
  const lower = raw.toLowerCase().replace(/^officer:\s*/, "").replace(/^director$/, "Dir").trim();
  if (lower === "dir") return "Dir";
  for (const [pattern, abbr] of Object.entries(ROLE_ABBREV)) {
    if (lower.includes(pattern)) return abbr;
  }
  return lower.length > 8 ? lower.slice(0, 7) + "…" : lower.charAt(0).toUpperCase() + lower.slice(1);
}

function txCode(transactionType: string): string {
  if (transactionType === "P-Purchase") return "P";
  if (transactionType === "S-Sale+OE") return "S·OE";
  if (transactionType.startsWith("S")) return "S";
  return transactionType.split("-")[0];
}

function stakeChangePct(trade: InsiderTrade): string {
  const owned = trade.securitiesOwned;
  const transacted = trade.securitiesTransacted;
  if (!owned || !transacted) return "—";
  const before = trade.isBuy ? owned - transacted : owned + transacted;
  if (before <= 0) return "new";
  const pct = ((owned - before) / before) * 100;
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(0)}%`;
}

function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    const last = parts[0];
    const first = parts[1];
    return `${first[0]}. ${last.charAt(0) + last.slice(1).toLowerCase()}`;
  }
  return name.length > 16 ? name.slice(0, 14) + "…" : name;
}

const ROW = 53;
const HEADINGS = 30;

function TradeRow({ trade }: { trade: InsiderTrade }) {
  const { isBuy, flags } = trade;
  const role = abbreviateRole(trade.typeOfOwner);
  const flag = isBuy ? null
    : flags.clusterSell ? { label: "Cluster", color: C.bad, title: `3+ insiders sold within 30 days${flags.clusterIncludesCFO ? ", CFO included" : ""}` }
    : flags.discretionary ? { label: "Discr.", color: C.warn, title: "Discretionary: a voluntary open-market sale" }
    : null;
  return (
    <tr>
      <td className="num" style={{ color: C.text2 }}>{formatDate(trade.transactionDate)}</td>
      <td className="left" style={{ height: ROW }}>
        <span title={trade.reportingName}>{shortName(trade.reportingName)}</span><br />
        <span className="fine" title={trade.typeOfOwner} style={HIGH_SIGNAL_ROLES.has(role) ? { color: C.accent } : undefined}>{role}</span>
      </td>
      <td className="left">
        <span style={{ color: isBuy ? C.good : flags.clusterSell ? C.bad : undefined }}>{txCode(trade.transactionType)}</span>
        {flag && <><br /><span className="fine" title={flag.title} style={{ color: flag.color }}>{flag.label}</span></>}
      </td>
      <td className="num">
        {trade.totalValue > 0 ? formatValue(trade.totalValue) : "—"}<br />
        <span className="fine">{formatShares(trade.securitiesTransacted)} sh</span>
      </td>
      <td className="num" style={{ color: isBuy ? C.good : C.bad }}>{stakeChangePct(trade)}</td>
    </tr>
  );
}

export function InsiderTradingTable({ data, loading, fetchedAt }: InsiderTradingTableProps) {
  const [windowDays, setWindowDays] = useState<180 | 730>(180);
  const [page, setPage] = useState(0);
  const [ref, perPage] = useRowsThatFit(ROW, HEADINGS, 2);

  // Reset page when underlying data changes (new ticker searched)
  const [prevFetchedAt, setPrevFetchedAt] = useState(fetchedAt);
  if (fetchedAt !== prevFetchedAt) {
    setPrevFetchedAt(fetchedAt);
    setPage(0);
  }

  // Derive filtered trades, summary, and display list from props + windowDays
  const { windowSummary, displayTrades } = useMemo(() => {
    const trades = data?.trades ?? [];
    const cutoffMs = fetchedAt - windowDays * 24 * 60 * 60 * 1000;
    const windowTrades = trades.filter(
      t => new Date(t.transactionDate).getTime() >= cutoffMs
    );

    // Summary counts
    let buys = 0, sells = 0, disc = 0, hasCluster = false;
    for (const t of windowTrades) {
      if (t.isBuy) buys++; else sells++;
      if (t.flags.discretionary) disc++;
      if (t.flags.clusterSell) hasCluster = true;
    }
    // Collect by priority group, dedup, then build a single sorted array
    const seen = new Set<string>();
    const grouped: [number, InsiderTrade][] = [];
    for (const t of windowTrades) {
      const k = `${t.transactionDate}-${t.reportingCik || t.reportingName}`;
      if (seen.has(k)) continue;
      seen.add(k);
      const priority = t.flags.clusterSell ? 0 : t.flags.discretionary ? 1 : t.isBuy ? 2 : -1;
      if (priority >= 0) grouped.push([priority, t]);
    }
    grouped.sort((a, b) =>
      new Date(b[1].transactionDate).getTime() - new Date(a[1].transactionDate).getTime()
    );

    return {
      windowSummary: { buys, sells, disc, hasCluster },
      displayTrades: grouped.map(g => g[1]),
    };
  }, [data, fetchedAt, windowDays]);

  const { buys, sells, disc, hasCluster } = windowSummary;

  const totalTrades = displayTrades.length;
  const totalPages = Math.max(1, Math.ceil(totalTrades / perPage));
  const safePage = Math.min(page, totalPages - 1);
  const pageTrades = displayTrades.slice(safePage * perPage, (safePage + 1) * perPage);

  const hasData = data !== null;
  const windowLabel = windowDays === 180 ? "6 months" : "2 years";

  return (
    <div className="graph">
      <div className="row" style={{ borderBottom: 0, padding: 0 }}>
        <h3 className="label">
          Insiders{hasData && <>: <span style={{ color: C.good }}>{buys} {buys === 1 ? "buy" : "buys"}</span>, {sells} {sells === 1 ? "sell" : "sells"}{disc > 0 && <span className="wide-only" style={{ color: C.warn }}>, {disc} discretionary</span>}</>}
        </h3>
        <div className="bank" role="group" aria-label="Trades from the last">
          <button type="button" aria-pressed={windowDays === 180} aria-label="6 months" onClick={() => { setWindowDays(180); setPage(0); }}>6m</button>
          <button type="button" aria-pressed={windowDays === 730} aria-label="2 years" onClick={() => { setWindowDays(730); setPage(0); }}>2y</button>
        </div>
      </div>

      {hasCluster && (
        <div className="notice" style={{ color: C.bad, paddingBlock: 4 }}><PixelIcon name="warning" size={18} /><p>Cluster<span className="wide-only"> alert</span>: 3+ sold in 30 days</p></div>
      )}

      {loading && <p className="prose" role="status">Loading insider trades…</p>}
      {!loading && hasData && totalTrades === 0 && <p className="prose">No meaningful trades in the last {windowLabel}.</p>}

      {!loading && totalTrades > 0 && (
        <>
          <div ref={ref} style={{ flex: "1 1 0", minHeight: 0, overflow: "hidden auto" }}>
            <table className="data-table is-insiders">
              <caption className="sr-only">Insider trading activity, cluster and discretionary sells and purchases</caption>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col" className="left">Insider</th>
                  <th scope="col" className="left" title="P = purchase, S = open-market sell, S·OE = sell on option exercise">Code</th>
                  <th scope="col">Value</th>
                  <th scope="col" title="% change in total shares held">Stake</th>
                </tr>
              </thead>
              <tbody>
                {pageTrades.map((trade, i) => (
                  <TradeRow key={`${trade.transactionDate}-${trade.reportingCik || i}`} trade={trade} />
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && <Stepper unit="page of trades" index={safePage} count={totalPages} onChange={setPage}>Page {safePage + 1} of {totalPages}</Stepper>}
          <p className="fine">P purchase, S sell, S·OE <span className="wide-only">sell </span>on option<span className="wide-only"> exercise. <span style={{ color: C.accent }}>Gold role</span> = C-suite.</span></p>
        </>
      )}
    </div>
  );
}
