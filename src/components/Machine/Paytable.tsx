import { DEEP_DISCOUNT_FACTOR, FAIR_PRICE_FACTOR, STD_THRESHOLD, VERDICT } from "../../lib/constants.ts";
import type { VerdictKey } from "../../lib/types.ts";
import { PixelIcon } from "./PixelIcon.tsx";
import { VERDICT_SYMBOL } from "./verdictSymbol.ts";

const DEEP = Math.floor(STD_THRESHOLD * DEEP_DISCOUNT_FACTOR);
const FAIR = Math.floor(STD_THRESHOLD * FAIR_PRICE_FACTOR);
// The two upper bounds calcTUP uses
const STRETCHED = Math.floor(STD_THRESHOLD * 1.2);
const FULL = Math.floor(STD_THRESHOLD * 1.5);

const ROWS: [VerdictKey, string][] = [
  ["strong_buy", `${DEEP} or less`],
  ["buy", `${DEEP + 1}–${FAIR}`],
  ["hold", `${FAIR + 1}–${STRETCHED}`],
  ["stretched", `${STRETCHED + 1}–${FULL}`],
  ["avoid", `${FULL + 1} or more`],
];

/** What the reels can land on, and what it means. */
export function Paytable() {
  return (
    <div className="paytable">
      <p className="prose">
        The reels stop on the years a company&apos;s earnings need to pay back its price. Fewer years, better payout.
      </p>
      <table className="data-table">
        <caption className="sr-only">What each payback means</caption>
        <thead><tr><th scope="col">Symbol</th><th scope="col">Years</th><th scope="col">Verdict</th></tr></thead>
        <tbody>
          {ROWS.map(([key, years]) => (
            <tr key={key}>
              <td><PixelIcon name={VERDICT_SYMBOL[key]} size={24} color={VERDICT[key].color} /></td>
              <td className="num">{years}</td>
              <td style={{ color: VERDICT[key].color }}>{VERDICT[key].label}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="notice" style={{ color: VERDICT.spec_buy.color }}>
        <PixelIcon name={VERDICT_SYMBOL.spec_buy} size={24} />
        <p>
          When the price is below its 200-day average, {FAIR} years or less shows as <strong>{VERDICT.spec_buy.label}</strong> and
          anything longer as {VERDICT.avoid.label}.
        </p>
      </div>
    </div>
  );
}
