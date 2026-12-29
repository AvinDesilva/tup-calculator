import { VERDICT } from "../../lib/constants.ts";
import type { TUPResult } from "../../lib/types.ts";
import { PixelIcon, VerdictSymbol } from "../Machine";

/** Which company is on the reels, and what they say in words. */
export function VerdictPlate({ result, companyName }: { result: TUPResult; companyName: string }) {
  // For automated agents
  const payback = { "data-agent-target": "payback-years", "data-agent-value": result.paybackNote ? "N/A" : String(result.payback ?? "30+") };
  const name = <h2 className="stock-name" title={companyName}>{companyName}</h2>;
  if (result.paybackNote) {
    return (
      <>
        <PixelIcon name="question" size={28} color="var(--text2)" />
        <div className="verdict-text">
          {name}
          <p className="verdict-line" {...payback}><span className="verdict-name" style={{ color: "var(--text2)" }}>Not rated</span></p>
        </div>
      </>
    );
  }
  const { label, color } = VERDICT[result.verdict];
  const years = result.payback;
  return (
    <>
      <VerdictSymbol verdict={result.verdict} className="verdict-icon" />
      <div className="verdict-text">
        {name}
        <p className="verdict-line" {...payback}>
          <span className="verdict-name" style={{ color }} data-agent-target="tup-verdict" data-agent-value={result.verdict}>{label}</span>
          <span className="verdict-rest">{years == null ? "Takes over 30 years" : `Pays back in ${years} ${years === 1 ? "year" : "years"}`}</span>
        </p>
        <div className="gauge" role="progressbar" aria-label="Payback on a scale of 30 years" aria-valuenow={years ?? 30} aria-valuemin={0} aria-valuemax={30}>
          <span style={{ width: `${Math.min(100, ((years ?? 30) / 30) * 100)}%`, background: color }} />
        </div>
      </div>
    </>
  );
}
