import { useState } from "react";
import { GICS_SECTORS } from "../../lib/constants.ts";
import { ETFS } from "../../lib/tickerSearch/etf.ts";
import { Glass, PixelIcon } from "../Machine";
import { FilterDropdown, type FilterOption } from "./FilterDropdown.tsx";
import { DEFAULT_FILTERS, filtersEqual, isDefault, CAPS, EXCHANGES, TUP_RANGES } from "./DiceFilterBar.helpers.ts";
import type { DiceFilterBarProps } from "./DiceFilterBar.types.ts";
import type { ExchangeFilter } from "../../lib/types.ts";

const SECTOR_OPTIONS: FilterOption[] = [
  { value: "", label: "All Sectors" },
  ...GICS_SECTORS.map(s => ({ value: s, label: s })),
];
const ETF_OPTIONS: FilterOption[] = [
  { value: "", label: "All Companies" },
  ...ETFS.map(e => ({ value: e.ticker, label: e.ticker, hint: e.tracks })),
];

const toggled = <T,>(list: T[], item: T) => list.includes(item) ? list.filter(x => x !== item) : [...list, item];

/** NYSE and NASDAQ combine; LSE and TSX each stand alone. */
function toggleExchange(selected: ExchangeFilter[], ex: ExchangeFilter): ExchangeFilter[] {
  const isUS = (e: ExchangeFilter) => e === "NYSE" || e === "NASDAQ";
  if (isUS(ex)) return toggled(selected.filter(isUS), ex);
  return selected.length === 1 && selected[0] === ex ? [] : [ex];
}

interface BankProps<T extends string> {
  label: string;
  name: string;
  options: T[];
  selected: T[];
  onToggle: (option: T) => void;
  onClear: () => void;
}

function Bank<T extends string>({ label, name, options, selected, onToggle, onClear }: BankProps<T>) {
  return (
    <div>
      <div className="label">{label}</div>
      <div className="bank" role="group" aria-label={name}>
        <button type="button" aria-pressed={selected.length === 0} onClick={onClear}>All</button>
        {options.map(o => (
          <button key={o} type="button" aria-pressed={selected.includes(o)} onClick={() => onToggle(o)}>{o}</button>
        ))}
      </div>
    </div>
  );
}

/** Sets the odds: which companies the lever draws from. */
export function DiceFilterBar({ activeFilters, onApply, onReset, onClose }: DiceFilterBarProps) {
  const [pending, setPending] = useState(activeFilters);
  // Follow changes made elsewhere, such as a tapped suggestion
  const [prevActive, setPrevActive] = useState(activeFilters);
  if (prevActive !== activeFilters) {
    setPrevActive(activeFilters);
    setPending(activeFilters);
  }

  const hasPendingChanges = !filtersEqual(pending, activeFilters);
  const canReset = !isDefault(activeFilters) || !isDefault(pending);

  return (
    <section className="sheet" aria-label="Lever odds">
      <div className="sheet-bar">
        <h2>Set the odds</h2>
        <button type="button" className="key" onClick={onClose} aria-label="Close odds"><PixelIcon name="close" /></button>
      </div>
      <Glass label="Settings">
        <div className="odds">
          <Bank label="Payback years" name="TUP range filter" options={TUP_RANGES} selected={pending.tupRange}
            onToggle={r => setPending(p => ({ ...p, tupRange: toggled(p.tupRange, r) }))}
            onClear={() => setPending(p => ({ ...p, tupRange: [] }))} />
          <Bank label="Company size" name="Market cap filter" options={CAPS} selected={pending.marketCap}
            onToggle={c => setPending(p => ({ ...p, marketCap: toggled(p.marketCap, c) }))}
            onClear={() => setPending(p => ({ ...p, marketCap: [] }))} />
          <Bank label="Exchange" name="Exchange filter" options={EXCHANGES} selected={pending.exchange}
            onToggle={e => setPending(p => ({ ...p, exchange: toggleExchange(p.exchange, e) }))}
            onClear={() => setPending(p => ({ ...p, exchange: [] }))} />
          <div className="odds-pair">
            <div>
              <div className="label">Sector</div>
              <FilterDropdown name="sector" options={SECTOR_OPTIONS} value={pending.sector} onChange={v => setPending(p => ({ ...p, sector: v }))} minWidth={240} />
            </div>
            <div>
              <div className="label">ETF</div>
              <FilterDropdown name="ETF" options={ETF_OPTIONS} value={pending.indexEtf} onChange={v => setPending(p => ({ ...p, indexEtf: v }))} minWidth={300} />
            </div>
          </div>
        </div>
      </Glass>
      <div className="sheet-actions">
        <button type="button" className="key" disabled={!canReset} onClick={() => { setPending(DEFAULT_FILTERS); onReset(); }}>Reset</button>
        <button type="button" className="key" data-tone="go" disabled={!hasPendingChanges} onClick={() => { onApply(pending); onClose(); }}>Lock in</button>
      </div>
    </section>
  );
}
