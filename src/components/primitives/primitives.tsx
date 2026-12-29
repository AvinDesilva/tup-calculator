import type { SectionLabelProps, DataRowProps } from "./primitives.types.ts";

export function SectionLabel({ num, title, badge }: SectionLabelProps) {
  return (
    <div className="heading">
      <h3>{num && `${num} `}{title}</h3>
      {badge}
    </div>
  );
}

/** A label with its value. `total` sets it off as what the rows above add up to. */
export function DataRow({ label, value, accent, total }: DataRowProps) {
  return (
    <div className="row" data-total={total || undefined}>
      <span className="label">{label}</span>
      <span className="value" style={accent ? { color: accent } : undefined}>{value}</span>
    </div>
  );
}
