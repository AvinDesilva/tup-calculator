interface ViewWindowToggleProps {
  viewYears: 2 | 5 | 10;
  setViewYears: (v: 2 | 5 | 10) => void;
}

export function ViewWindowToggle({ viewYears, setViewYears }: ViewWindowToggleProps) {
  return (
    <div className="row" style={{ borderBottom: 0, padding: 0 }}>
      <h3 className="label">Price and forecast</h3>
      <div className="bank" role="group" aria-label="Chart time window">
        {([2, 5, 10] as const).map(y => (
          <button key={y} type="button" onClick={() => setViewYears(y)} aria-pressed={viewYears === y} aria-label={`${y} year view`} style={{ minWidth: 42 }}>{y}Y</button>
        ))}
      </div>
    </div>
  );
}
