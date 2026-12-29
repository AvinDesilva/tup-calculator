import type { ReactNode } from "react";

export const SubHead = ({ children }: { children: ReactNode }) => <h2 className="subhead">{children}</h2>;

export const CalloutBlock = ({ label, children }: { label?: string; children: ReactNode }) => (
  <div className="callout">
    {label && <SubHead>{label}</SubHead>}
    <p className="prose">{children}</p>
  </div>
);

export const FormulaBlock = ({ label, children }: { label?: string; children: ReactNode }) => (
  <div className="formula">
    {label && <SubHead>{label}</SubHead>}
    <div>{children}</div>
  </div>
);

export const Terms = ({ rows }: { rows: [string, string][] }) => (
  <dl className="terms">
    {rows.map(([term, meaning]) => <div key={term} style={{ display: "contents" }}><dt>{term}</dt><dd>{meaning}</dd></div>)}
  </dl>
);

/** A worked example. The last row is what it comes to. */
export const Example = ({ title, rows, children }: { title: ReactNode; rows: [string, string][]; children?: ReactNode }) => (
  <div className="example">
    <SubHead>{title}</SubHead>
    {rows.map(([label, value], i) => (
      <div key={label} className="row" data-last={i === rows.length - 1 || undefined}><span>{label}</span><span>{value}</span></div>
    ))}
    {children}
  </div>
);

/** Three columns; a row's fourth value colours its first. */
export const ManualTable = ({ caption, head, rows }: { caption: string; head: string[]; rows: [string, string, string, string][] }) => (
  <table className="data-table">
    <caption className="sr-only">{caption}</caption>
    <thead><tr>{head.map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
    <tbody>
      {rows.map(([first, second, third, color]) => (
        <tr key={first + second}><td style={{ color }}>{first}</td><td>{second}</td><td>{third}</td></tr>
      ))}
    </tbody>
  </table>
);

export const Entries = ({ rows }: { rows: [string, string][] }) => (
  <>{rows.map(([title, text]) => <div key={title}><SubHead>{title}</SubHead><p className="prose">{text}</p></div>)}</>
);
