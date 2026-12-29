import { useMoney } from "../../../contexts/CurrencyContext.ts";
import { C } from "../../../lib/theme.ts";
import { netDebtPerShare } from "../../../lib/verdictCard/calcTUP.ts";
import { PixelIcon } from "../../Machine";
import { SectionLabel, DataRow } from "../../primitives";
import type { EnterpriseValueProps } from "./EnterpriseValue.types.ts";

export function EnterpriseValue({ inp, currencyNote, currencyMismatchWarning }: EnterpriseValueProps) {
  const { money, bigMoney } = useMoney();
  return (
    <div>
      <SectionLabel num="01" title="Enterprise Value" />
      {currencyMismatchWarning && (
        <div className="notice" style={{ color: C.warn, marginBottom: 8 }}>
          <PixelIcon name="warning" size={18} /><p>{currencyMismatchWarning}</p>
        </div>
      )}
      <DataRow label="Market Cap" value={bigMoney(inp.marketCap)} />
      <DataRow label="Total Debt" value={bigMoney(inp.debt)} />
      <DataRow label="Cash & Equiv." value={bigMoney(inp.cash)} />
      <DataRow label="Shares Outstanding" value={`${(inp.shares / 1e9).toFixed(3)}B`} />
      {currencyNote && <p className="fine" style={{ marginTop: 8 }}>{currencyNote}</p>}
      {inp.isFinancial && (
        <p className="fine" style={{ marginTop: 8 }}>
          Debt and cash are left out for financial companies, because they are mostly customer money and funding for loans.
        </p>
      )}
      <DataRow
        total
        accent={C.accent}
        label={<>Adj. Price<br /><span style={{ color: C.text3 }}>{inp.isFinancial ? "MktCap ÷ Shares" : "(MktCap + Debt − Cash) ÷ Shares"}</span></>}
        value={money(inp.marketCap / inp.shares + netDebtPerShare(inp))}
      />
    </div>
  );
}
