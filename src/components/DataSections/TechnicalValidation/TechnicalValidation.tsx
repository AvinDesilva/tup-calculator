import { useMoney } from "../../../contexts/CurrencyContext.ts";
import { C } from "../../../lib/theme.ts";
import { f } from "../../../lib/utils.ts";
import { PixelIcon } from "../../Machine";
import { SectionLabel, DataRow } from "../../primitives";
import type { TechnicalValidationProps } from "./TechnicalValidation.types.ts";

export function TechnicalValidation({ inp }: TechnicalValidationProps) {
  const { money } = useMoney();
  const { currentPrice, sma200 } = inp;
  const above = currentPrice >= sma200;
  return (
    <div>
      <SectionLabel num="03" title="Technical Validation" />
      <DataRow label="Current Price" value={money(currentPrice)} />
      <DataRow label="200-Day SMA" value={money(sma200)} />
      {currentPrice > 0 && sma200 > 0 && (
        <div className="notice" style={{ color: above ? C.good : C.bad, marginTop: 10 }}>
          <PixelIcon name={above ? "check" : "warning"} size={18} />
          <p>{above
            ? `Above SMA (+${f((currentPrice / sma200 - 1) * 100)}%)`
            : `Falling Knife: ${f((1 - currentPrice / sma200) * 100)}% below SMA`}</p>
        </div>
      )}
    </div>
  );
}
