import { useMoney } from "../../../contexts/CurrencyContext.ts";
import { C } from "../../../lib/theme.ts";
import { netDebtPerShare } from "../../../lib/verdictCard/calcTUP.ts";
import { SectionLabel, DataRow, DerivedStat } from "../../primitives";
import type { EnterpriseValueProps } from "./EnterpriseValue.types.ts";

export function EnterpriseValue({ inp, company, currencyNote, currencyMismatchWarning }: EnterpriseValueProps) {
  const { money, bigMoney } = useMoney();
  return (
    <div style={{ marginBottom: "32px" }}>
      <SectionLabel num="01" title="Enterprise Value" />
      {currencyMismatchWarning && (
        <div style={{ marginBottom: "12px", padding: "8px 12px", borderLeft: "2px solid #f5a020", background: "rgba(245,160,32,0.04)", display: "flex", gap: "8px", alignItems: "flex-start" }}>
          <span style={{ color: "#f5a020", flexShrink: 0 }}>⚠</span>
          <span style={{ fontSize: "10px", color: "#f5a020", lineHeight: 1.6 }}>{currencyMismatchWarning}</span>
        </div>
      )}
      <DataRow label="Market Cap"         value={company ? bigMoney(inp.marketCap) : "—"} />
      <DataRow label="Total Debt"         value={company ? bigMoney(inp.debt) : "—"} />
      <DataRow label="Cash & Equiv."      value={company ? bigMoney(inp.cash) : "—"} />
      <DataRow label="Shares Outstanding" value={company ? `${(inp.shares / 1e9).toFixed(3)}B` : "—"} />
      {company && currencyNote && (
        <p style={{ fontSize: "11px", color: C.text2, lineHeight: 1.6, margin: "8px 0 0" }}>{currencyNote}</p>
      )}
      {company && inp.isFinancial && (
        <p style={{ fontSize: "11px", color: C.text2, lineHeight: 1.6, margin: "8px 0 0" }}>
          Debt and cash are left out for financial companies, because they are mostly customer money and funding for loans.
        </p>
      )}
      {company && (
        <DerivedStat
          label={inp.isFinancial ? "Adj. Price = MktCap ÷ Shares" : "Adj. Price = (MktCap + Debt − Cash) ÷ Shares"}
          value={money(inp.marketCap / inp.shares + netDebtPerShare(inp))}
        />
      )}
    </div>
  );
}
