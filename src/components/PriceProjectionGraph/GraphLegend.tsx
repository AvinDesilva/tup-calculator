import type { CSSProperties } from "react";
import type { GrowthScenario } from "../../lib/types.ts";
import { COLORS, smaColor } from "./constants.ts";

interface GraphLegendProps {
  /** False when there are no projection lines to choose between. */
  showScenarios: boolean;
  growthScenario: GrowthScenario;
  onScenarioChange?: (s: GrowthScenario) => void;
  showSma: boolean;
  setShowSma: React.Dispatch<React.SetStateAction<boolean>>;
  sma200: number;
  introScenario?: GrowthScenario | null;
  introPending?: boolean;
  onIntroCancel?: () => void;
}

const lit = (color: string) => ({ "--lit": color, color }) as CSSProperties;

/** The line switches under the graph. Each is lettered in its line's colour. */
export function GraphLegend({ showScenarios, growthScenario, onScenarioChange, showSma, setShowSma, sma200, introScenario, introPending, onIntroCancel }: GraphLegendProps) {
  const active = introPending ? null : (introScenario ?? growthScenario);
  return (
    <div className="bank" role="group" aria-label={showScenarios ? "Projection scenario" : "Graph lines"}>
      {showScenarios && (["bear", "base", "bull"] as const).map(key => (
        <button key={key} type="button" onClick={() => { onIntroCancel?.(); onScenarioChange?.(key); }} aria-pressed={active === key} aria-label={`${key} scenario`} style={lit(COLORS[key])}>
          {key}
        </button>
      ))}
      {sma200 > 0 && (
        <button type="button" onClick={() => setShowSma(s => !s)} aria-pressed={showSma} aria-label="Toggle 200-day SMA line" style={lit(smaColor)}>200 SMA</button>
      )}
    </div>
  );
}
