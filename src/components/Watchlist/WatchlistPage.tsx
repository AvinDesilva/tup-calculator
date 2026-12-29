import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { C } from "../../lib/theme.ts";
import { VERDICT } from "../../lib/constants.ts";
import { watchlistPrice } from "../../lib/currency.ts";
import type { VerdictKey } from "../../lib/types.ts";
import type { WatchlistItem } from "../../lib/api/watchlist.ts";
import { getDailySearchCounts, type DailySearchCount } from "../../lib/api/searchHistory.ts";
import { useAuth } from "../../contexts/useAuth.ts";
import { Deck, Glass, Machine, PixelIcon, Screen, Stepper, VERDICT_SYMBOL, useRowsThatFit } from "../Machine";
import type { MachineState } from "../Machine";
import { WatchlistHero } from "./WatchlistHero.tsx";

interface WatchlistPageProps {
  machine: MachineState;
  marquee: ReactNode;
  items: WatchlistItem[];
  onBack: () => void;
  onSelectTicker: (ticker: string) => void;
  onRemove: (ticker: string) => void;
}

const isVerdict = (v: string | null): v is VerdictKey => v != null && v in VERDICT;

function formatPayback(years: number | null): string {
  if (years == null) return "--";
  if (years >= 30) return "30+";
  const fixed = years.toFixed(1);
  return fixed.endsWith(".0") ? fixed.slice(0, -2) : fixed;
}

const priceOf = (item: WatchlistItem) =>
  item.currentPrice != null ? watchlistPrice(item.currentPrice, item.currency, item.ticker) : "--";

const Average = ({ above }: { above: boolean }) => <span style={{ color: above ? C.good : C.bad }}>{above ? "Above" : "Below"}</span>;

function Detail({ item, onBack, onSelect, onRemove }: { item: WatchlistItem; onBack: () => void; onSelect: () => void; onRemove: () => void }) {
  const verdict = isVerdict(item.verdict) ? VERDICT[item.verdict] : null;
  return (
    <div className="stack">
      <button type="button" className="key" onClick={onBack}><PixelIcon name="left" />All stocks</button>
      <div>
        <h3 className="title" style={{ color: C.accent }}>{item.ticker}</h3>
        <p className="prose">{item.companyName}</p>
      </div>
      <div>
        <div className="row"><span className="label">Payback</span><span className="value">{formatPayback(item.paybackYears)}{item.paybackYears != null && " yrs"}</span></div>
        <div className="row"><span className="label">Verdict</span><span className="value" style={{ color: verdict?.color }}>{verdict?.label ?? "--"}</span></div>
        <div className="row"><span className="label">200-day SMA</span><span className="value"><Average above={item.sma200Cleared} /></span></div>
        <div className="row"><span className="label">Price when saved</span><span className="value">{priceOf(item)}</span></div>
      </div>
      <div className="sheet-actions">
        <button type="button" className="key" onClick={onRemove}>Remove</button>
        <button type="button" className="key" data-tone="go" onClick={onSelect}>Play it</button>
      </div>
    </div>
  );
}

function List({ items, onOpen, onSelect }: { items: WatchlistItem[]; onOpen: (ticker: string) => void; onSelect: (ticker: string) => void }) {
  const [ref, perPage] = useRowsThatFit(44, 34);
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(items.length / perPage));
  const current = Math.min(page, pages - 1);
  return (
    <div className="graph">
      <div ref={ref} style={{ flex: "1 1 0", minHeight: 0, overflow: "hidden auto" }}>
        <table className="data-table is-tall">
          <caption className="sr-only">Your stock watchlist</caption>
          <thead>
            <tr>
              <th scope="col">Ticker</th>
              <th scope="col" className="left wide-only">Company</th>
              <th scope="col">Payback</th>
              <th scope="col" className="left">Verdict</th>
              <th scope="col" className="wide-only">200-SMA</th>
              <th scope="col" className="wide-only">Price</th>
              <th scope="col"><span className="sr-only">Details</span></th>
            </tr>
          </thead>
          <tbody>
            {items.slice(current * perPage, (current + 1) * perPage).map(item => {
              const key = isVerdict(item.verdict) ? item.verdict : null;
              return (
                <tr key={item.ticker}>
                  <td><button type="button" className="link" onClick={() => onSelect(item.ticker)} aria-label={`Play ${item.ticker}, ${item.companyName}`}>{item.ticker}</button></td>
                  <td className="left wide-only"><span className="clip">{item.companyName}</span></td>
                  <td className="num">{formatPayback(item.paybackYears)}</td>
                  <td className="left" style={{ color: key ? VERDICT[key].color : undefined }}>
                    {key ? <span className="symbol-label"><PixelIcon name={VERDICT_SYMBOL[key]} size={20} />{VERDICT[key].label}</span> : "--"}
                  </td>
                  <td className="wide-only"><Average above={item.sma200Cleared} /></td>
                  <td className="num wide-only">{priceOf(item)}</td>
                  <td><button type="button" className="key" onClick={() => onOpen(item.ticker)} aria-label={`Details for ${item.ticker}`}><PixelIcon name="right" size={14} /></button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pages > 1 && <Stepper unit="page of stocks" index={current} count={pages} onChange={setPage}>Page {current + 1} of {pages}</Stepper>}
    </div>
  );
}

export function WatchlistPage({ machine, marquee, items, onBack, onSelectTicker, onRemove }: WatchlistPageProps) {
  const [open, setOpen] = useState<string | null>(null);
  const [page, setPage] = useState<"stocks" | "card">("stocks");
  const { user } = useAuth();
  const [dailyCounts, setDailyCounts] = useState<DailySearchCount[]>([]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    getDailySearchCounts(84)
      .then(d => { if (!cancelled) setDailyCounts(d); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user]);

  const opened = items.find(i => i.ticker === open);
  const stocks = items.length === 0 ? (
    <div className="ticket">
      <PixelIcon name="star" size={36} color="var(--amber)" />
      <h2 className="title">Your watchlist is empty</h2>
      <p className="prose">Search for a stock and tap the star to add it.</p>
      <button type="button" className="key" data-tone="go" onClick={onBack}>Find a stock</button>
    </div>
  ) : opened ? (
    <Detail item={opened} onBack={() => setOpen(null)} onSelect={() => onSelectTicker(opened.ticker)} onRemove={() => { setOpen(null); onRemove(opened.ticker); }} />
  ) : <List items={items} onOpen={setOpen} onSelect={onSelectTicker} />;

  const card = user && <WatchlistHero displayName={user.displayName || user.email} dailyCounts={dailyCounts} />;
  const single = machine.layout === "single";
  const screen = (
    <Screen
      title="Watchlist"
      page={single ? page : "stocks"}
      onPageChange={setPage}
      pages={[
        { id: "stocks", label: `${items.length} ${items.length === 1 ? "stock" : "stocks"}`, content: stocks, fill: items.length > 0 && !opened },
        ...(single && card ? [{ id: "card" as const, label: "Player card", content: card }] : []),
      ]}
    />
  );
  const split = !single && card;

  return (
    <Machine
      {...machine}
      marquee={marquee}
      main={split ? <Glass label="Player card">{card}</Glass> : screen}
      wing={split ? screen : undefined}
      deck={<Deck label="Watchlist" buttons={[{ id: "back", label: "Back to the machine", icon: "home", onPress: onBack }]} />}
    />
  );
}
