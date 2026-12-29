import { memo, useState } from "react";
import type { ReactNode } from "react";
import { useMoney } from "../../contexts/CurrencyContext.ts";
import { C, signColor } from "../../lib/theme.ts";
import { f } from "../../lib/utils.ts";
import type { GrowthScenario, TUPResult } from "../../lib/types.ts";
import { PixelIcon } from "../Machine";
import type { IconName } from "../Machine";
import { NumberEdit, useHoldRepeat } from "../primitives";
import type { PayoutPanelProps } from "./VerdictCard.types.ts";

const SCENARIOS: { key: GrowthScenario; color: string }[] = [
  { key: "bear", color: C.bad },
  { key: "base", color: C.text1 },
  { key: "bull", color: C.good },
];

function Notice({ icon, color, title, momentum, children }: { icon: IconName; color: string; title: string; momentum?: "above-200d-sma" | "below-200d-sma"; children: ReactNode }) {
  return (
    <div className="notice" style={{ color }}>
      <PixelIcon name={icon} size={18} />
      <div><strong className="notice-title">{title}</strong><p {...(momentum && { "data-agent-target": "momentum-score", "data-agent-value": momentum })}>{children}</p></div>
    </div>
  );
}

function Warnings({ result }: { result: TUPResult }) {
  const { money } = useMoney();
  const average = result.sma200 > 0 ? ` of ${money(result.sma200)}` : "";
  return (
    <>
      {result.paybackNote && <Notice icon="question" color={C.text2} title="Calculation not applicable">{result.paybackNote}</Notice>}
      {!result.paybackNote && !result.fallingKnife && result.sma200 > 0 && (
        <Notice icon="check" color={C.accentAlt} title="Technically sound" momentum="above-200d-sma">
          Price is trading above the 200-day SMA{average}, confirming an uptrend.
        </Notice>
      )}
      {result.fallingKnife && result.verdict === "spec_buy" && (
        <Notice icon="warning" color={C.warn} title="Warning: technically weak" momentum="below-200d-sma">
          The math suggests a Buy, but the stock is in a downtrend (trading below its 200-day SMA{average}). Consider
          scaling in only after price stabilizes above the 200-day SMA.
        </Notice>
      )}
      {result.fallingKnife && result.verdict === "avoid" && (
        <Notice icon="warning" color={C.bad} title="Falling knife" momentum="below-200d-sma">Price below 200-day SMA. Technical avoid.</Notice>
      )}
      {result.tamWarning && (
        <Notice icon="warning" color={C.warn} title="TAM warning">Implied Y10 revenue exceeds $5T. Growth may be unrealistic.</Notice>
      )}
    </>
  );
}

function Target({ label, price, currentPrice }: { label: string; price: number; currentPrice: number }) {
  const { money } = useMoney();
  // Targets are share prices, so they compare with the share price in both price modes
  const pct = currentPrice > 0 ? ((price - currentPrice) / currentPrice) * 100 : null;
  return (
    <div className="tile">
      <span className="label">{label}</span>
      <span className="value" style={{ color: pct != null && pct >= 0 ? C.good : C.warn }}>{money(price, 2)}</span>
      {pct != null && <span className="fine">{pct > 0 ? "+" : ""}{pct.toFixed(1)}%</span>}
    </div>
  );
}

/** Everything behind the number on the reels, and the controls that change it. */
function PayoutPanelImpl({ show = "all", result, currentPrice, targets, onGrowthStep, onGrowthSet, growthScenario, onScenarioChange, hasScenarioData, priceMode, onPriceModeChange }: PayoutPanelProps) {
  const { money } = useMoney();
  const holdDown = useHoldRepeat(() => onGrowthStep(-1));
  const holdUp = useHoldRepeat(() => onGrowthStep(1));
  const [editing, setEditing] = useState(false);
  const growth = f(result.gr * 100);

  const controls = (
    <div className="payout">
      <div>
        <div className="row">
          {currentPrice > 0 ? (
            <div className="bank" role="group" aria-label="Price to pay back">
              <button type="button" aria-pressed={priceMode === "adj"} onClick={() => onPriceModeChange("adj")}>Adj. price</button>
              <button type="button" aria-pressed={priceMode === "listed"} onClick={() => onPriceModeChange("listed")}>Listed</button>
            </div>
          ) : <span className="label">Adj. price</span>}
          <span className="value">
            {priceMode === "adj" && currentPrice > 0 && <span style={{ color: "var(--text2)", fontSize: 19 }}>{money(currentPrice)} &gt; </span>}
            <span data-agent-target={priceMode === "adj" ? "adjusted-price" : undefined}>{money(priceMode === "adj" ? result.adjPrice : currentPrice)}</span>
          </span>
        </div>
        <div className="row"><span className="label">EPS base</span><span className="value" data-agent-target="base-eps">{money(result.epsBase)}</span></div>
        <div className="row">
          <span className="label">Growth a year</span>
          <span className="value" style={{ color: signColor(result.gr) }}>
            {editing
              ? <NumberEdit label="Edit growth rate" initial={growth} onSave={v => onGrowthSet(Math.min(v, 200))} onClose={() => setEditing(false)} />
              : <button type="button" className="editable" data-agent-target="blended-growth" data-agent-value={growth} aria-label={`Edit growth rate, currently ${growth}%`} onClick={() => setEditing(true)}>{growth}%</button>}
          </span>
        </div>
      </div>

      <div className="payout-growth">
        <button type="button" className="key" aria-label="Decrease growth rate" {...holdDown} style={hasScenarioData ? undefined : { flex: 1 }}><span aria-hidden="true" style={{ fontSize: 20 }}>-</span></button>
        {hasScenarioData && (
          <div className="bank" role="group" aria-label="Growth scenario">
            {SCENARIOS.map(({ key, color }) => (
              <button key={key} type="button" aria-pressed={growthScenario === key} onClick={() => onScenarioChange(key)} style={{ "--lit": color } as React.CSSProperties}>{key}</button>
            ))}
          </div>
        )}
        <button type="button" className="key" aria-label="Increase growth rate" {...holdUp} style={hasScenarioData ? undefined : { flex: 1 }}><span aria-hidden="true" style={{ fontSize: 20 }}>+</span></button>
      </div>
    </div>
  );

  const signals = (
    <div className="payout signals">
      {(targets.deepDiscount != null || targets.fairPrice != null) && (
        <div className="tiles">
          {targets.deepDiscount != null && <Target label="Deeply discounted below" price={targets.deepDiscount} currentPrice={currentPrice} />}
          {targets.fairPrice != null && <Target label="Fairly priced below" price={targets.fairPrice} currentPrice={currentPrice} />}
        </div>
      )}

      <Warnings result={result} />
    </div>
  );

  if (show === "controls") return controls;
  if (show === "signals") return signals;
  return <div className="payout-both">{controls}{signals}</div>;
}

export const PayoutPanel = memo(PayoutPanelImpl);
