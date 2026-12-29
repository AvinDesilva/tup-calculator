import { VERDICT } from "../../lib/constants.ts";
import type { TUPResult } from "../../lib/types.ts";
import { PixelIcon, VERDICT_SYMBOL } from "../Machine";

/** What the reels say, in words. */
export function VerdictPlate({ result, companyName }: { result: TUPResult; companyName: string }) {
  // For automated agents
  const payback = { "data-agent-target": "payback-years", "data-agent-value": result.paybackNote ? "N/A" : String(result.payback ?? "30+") };
  const name = <b>{companyName}</b>;
  if (result.paybackNote) {
    return (
      <>
        <PixelIcon name="question" size={28} color="var(--text2)" />
        <div className="verdict-text">
          <h2 className="verdict-name" style={{ color: "var(--text2)" }}>Not rated</h2>
          <p className="verdict-sub" {...payback}>Payback can&apos;t be worked out for {name}</p>
        </div>
      </>
    );
  }
  const { label, color } = VERDICT[result.verdict];
  const years = result.payback;
  return (
    <>
      <PixelIcon name={VERDICT_SYMBOL[result.verdict]} size={32} color={color} className="verdict-icon" />
      <div className="verdict-text">
        <h2 className="verdict-name" style={{ color }} data-agent-target="tup-verdict" data-agent-value={result.verdict}>{label}</h2>
        <p className="verdict-sub" {...payback}>
          {years == null
            ? <>{name} <span className="verdict-rest">takes over 30 years</span></>
            : <>{name} <span className="verdict-rest">pays back in {years} {years === 1 ? "year" : "years"}</span></>}
        </p>
        <div className="gauge" role="progressbar" aria-label="Payback on a scale of 30 years" aria-valuenow={years ?? 30} aria-valuemin={0} aria-valuemax={30}>
          <span style={{ width: `${Math.min(100, ((years ?? 30) / 30) * 100)}%`, background: color }} />
        </div>
      </div>
    </>
  );
}
