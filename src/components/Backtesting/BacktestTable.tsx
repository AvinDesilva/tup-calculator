import { useState } from "react";
import type { ReactNode } from "react";
import { useMoney } from "../../contexts/CurrencyContext.ts";
import { C, signColor } from "../../lib/theme.ts";
import { VERDICT } from "../../lib/constants.ts";
import { compactAmount } from "../../lib/utils.ts";
import type { BacktestRow } from "../../lib/backtesting/types.ts";
import { PixelIcon, Stepper, VERDICT_SYMBOL, useRowsThatFit } from "../Machine";
import { SectionLabel } from "../primitives";

const None = ({ children = "—" }: { children?: ReactNode }) => <span style={{ color: C.text3 }}>{children}</span>;

/** A signed percentage, green or red. */
const Pct = ({ value }: { value: number | null }) =>
  value == null ? <None /> : <span style={{ color: signColor(value) }}>{value > 0 ? "+" : ""}{value.toFixed(1)}%</span>;

function Accuracy({ value }: { value: number | null }) {
  if (value == null) return <None />;
  const pct = value * 100;
  return <span style={{ color: pct >= 70 ? C.good : pct >= 40 ? C.text1 : C.bad }}>{pct.toFixed(0)}%</span>;
}

const years = (payback: number | null) => payback != null ? `${payback} yrs` : <None>N/A</None>;

function Detail({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <div className="row">
      <span className="label">{label}</span>
      <span className="value">{children}{note && <small>{note}</small>}</span>
    </div>
  );
}

/** Everything about one year: what was bought, at what price, and how it went. */
export function BacktestYear({ row, spyUnavailable }: { row: BacktestRow; spyUnavailable: boolean }) {
  const { money, bigMoney } = useMoney();
  const { snapshot, adjPrice, epsBase, grTerminal, fallingKnife, verdict } = row;
  const inp = snapshot.inputState;
  const hasAverage = inp.sma200 > 0;
  const vsAverage = hasAverage && inp.currentPrice > 0 ? ((inp.currentPrice - inp.sma200) / inp.sma200) * 100 : null;
  return (
    <div className="stack">
      <div className="row" style={{ borderBottom: 0 }}>
        <PixelIcon name={VERDICT_SYMBOL[verdict]} size={28} color={VERDICT[verdict].color} />
        <h3 className="verdict-name" style={{ flex: 1, color: VERDICT[verdict].color }}>{VERDICT[verdict].label}</h3>
        <span className="value">{years(row.paybackYears)}</span>
      </div>
      <div className="detail-cols">
        <section>
          <SectionLabel title="How it went" />
          <Detail label="3yr return"><Pct value={row.return3yr} /></Detail>
          <Detail label="5yr return"><Pct value={row.return5yr} /></Detail>
          <Detail label="7yr return"><Pct value={row.return7yr} /></Detail>
          {!spyUnavailable && <Detail label="5yr alpha"><Pct value={row.alpha5yr} /></Detail>}
          <Detail label="Earnings accuracy"><Accuracy value={row.earningsAccuracy} /></Detail>
          <Detail label="Max drawdown"><Pct value={row.maxDrawdown3yr} /></Detail>
        </section>
        <section>
          <SectionLabel title="Enterprise Value" />
          <Detail label="Market cap">{bigMoney(inp.marketCap)}</Detail>
          <Detail label="Total debt" note={snapshot.debtAvailable ? undefined : "estimated"}>{bigMoney(inp.debt)}</Detail>
          <Detail label="Cash">{bigMoney(inp.cash)}</Detail>
          <Detail label="Shares">{compactAmount(inp.shares)}</Detail>
          <Detail label="Adj. share price" note="EV ÷ shares"><span style={{ color: C.accent }}>{money(adjPrice)}</span></Detail>
        </section>
        <section>
          <SectionLabel title="Earnings" />
          <Detail label="TTM EPS">{money(inp.ttmEPS, 3)}</Detail>
          <Detail label="Forward EPS" note="actual Y+1">{money(inp.forwardEPS, 3)}</Detail>
          <Detail label="Base EPS" note="(TTM + Fwd) ÷ 2">{epsBase != null ? <span style={{ color: C.accent }}>{money(epsBase, 3)}</span> : <None />}</Detail>
        </section>
        <section>
          <SectionLabel title="Growth Rates" />
          <Detail label="Hist. CAGR" note="to snapshot yr"><Pct value={snapshot.historicalCAGR} /></Detail>
          <Detail label="Fwd Y1" note="actual next yr"><Pct value={snapshot.fwdGrowthY1} /></Detail>
          <Detail label="Fwd Y2" note="actual +2 yr"><Pct value={snapshot.fwdGrowthY2} /></Detail>
          <Detail label="Terminal rate" note="blended, used in TUP"><Pct value={grTerminal != null ? grTerminal * 100 : null} /></Detail>
          <Detail label="Decay mode">Fixed Friction</Detail>
        </section>
        <section>
          <SectionLabel title="Technical" />
          <Detail label="Entry price">{money(snapshot.snapshotPrice)}</Detail>
          <Detail label="200-day SMA">{hasAverage ? money(inp.sma200) : <None>N/A</None>}</Detail>
          <Detail label="vs. SMA"><Pct value={vsAverage} /></Detail>
          <Detail label="Falling knife"><span style={{ color: fallingKnife ? C.bad : C.text2 }}>{hasAverage ? (fallingKnife ? "Yes" : "No") : "N/A"}</span></Detail>
          {inp.operatingMargin != null && <Detail label="Op. margin">{inp.operatingMargin.toFixed(1)}%</Detail>}
        </section>
      </div>
    </div>
  );
}

interface BacktestTableProps {
  rows: BacktestRow[];
  spyUnavailable: boolean;
  onOpenYear: (year: number) => void;
}

/** One row a year. Narrow glass drops columns; pressing a year shows all of it. */
export function BacktestTable({ rows, spyUnavailable, onOpenYear }: BacktestTableProps) {
  const { money } = useMoney();
  const [ref, perPage] = useRowsThatFit(38, 34);
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / perPage));
  const current = Math.min(page, pages - 1);
  return (
    <div className="graph">
      <div ref={ref} style={{ flex: "1 1 0", minHeight: 0, overflow: "hidden auto" }}>
        <table className="data-table is-tall">
          <caption className="sr-only">Historical TUP signal backtesting results</caption>
          <thead>
            <tr>
              <th scope="col">Year</th>
              <th scope="col">Entry</th>
              <th scope="col" className="left">Signal</th>
              <th scope="col">Payback</th>
              <th scope="col" className="wide-only">3yr</th>
              <th scope="col">5yr <span className="wide-only">return</span></th>
              <th scope="col" className="wide-only">7yr</th>
              {!spyUnavailable && <th scope="col" className="wide-only">5yr alpha</th>}
              <th scope="col" className="wide-only">Max DD</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(current * perPage, (current + 1) * perPage).map(row => {
              const { snapshot, verdict, paybackYears } = row;
              const meta = VERDICT[verdict];
              return (
                <tr key={snapshot.year}>
                  <td>
                    <button type="button" className="editable" aria-label={`Show all of ${snapshot.year}`} onClick={() => onOpenYear(snapshot.year)}>
                      {snapshot.year}{!snapshot.debtAvailable && "†"}
                    </button>
                  </td>
                  <td className="num">{money(snapshot.snapshotPrice)}</td>
                  <td className="left" style={{ color: meta.color }}>
                    <span className="symbol-label" aria-hidden="true" title={meta.label}><PixelIcon name={VERDICT_SYMBOL[verdict]} size={20} /><span className="verdict-word">{meta.label}</span></span>
                    <span className="sr-only">{meta.label}</span>
                  </td>
                  <td className="num">{years(paybackYears)}</td>
                  <td className="num wide-only"><Pct value={row.return3yr} /></td>
                  <td className="num"><Pct value={row.return5yr} /></td>
                  <td className="num wide-only"><Pct value={row.return7yr} /></td>
                  {!spyUnavailable && <td className="num wide-only"><Pct value={row.alpha5yr} /></td>}
                  <td className="num wide-only"><Pct value={row.maxDrawdown3yr} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pages > 1
        ? <Stepper unit="page of years" index={current} count={pages} onChange={setPage}>Press a year for all of it<br />Page {current + 1} of {pages}</Stepper>
        : <p className="fine">Press a year to see all of it.</p>}
    </div>
  );
}
