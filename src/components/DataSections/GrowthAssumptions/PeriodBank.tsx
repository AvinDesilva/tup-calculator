interface PeriodBankProps {
  period: "5yr" | "10yr";
  years: { short: number; long: number };
  onChange: (period: "5yr" | "10yr") => void;
}

/** Which stretch of past growth counts. Only offers the long one when there is enough history. */
export function PeriodBank({ period, years, onChange }: PeriodBankProps) {
  return (
    <div className="bank" role="group" aria-label="Years of past growth">
      <button type="button" aria-pressed={period === "5yr"} onClick={() => onChange("5yr")}>{years.short}yr</button>
      {years.long > years.short && <button type="button" aria-pressed={period === "10yr"} onClick={() => onChange("10yr")}>{years.long}yr</button>}
    </div>
  );
}
