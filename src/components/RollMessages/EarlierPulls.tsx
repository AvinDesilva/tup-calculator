/** Stocks the lever landed on before this one. `recent` starts with the one on screen. */
export function EarlierPulls({ recent, onRevisit }: { recent: string[]; onRevisit: (ticker: string) => void }) {
  const earlier = recent.slice(1);
  if (earlier.length === 0) return null;
  return (
    <div>
      <div className="label">Earlier pulls</div>
      <div className="bank">
        {earlier.map(t => (
          <button key={t} type="button" onClick={() => onRevisit(t)} aria-label={`Go back to ${t}`}>{t}</button>
        ))}
      </div>
    </div>
  );
}
