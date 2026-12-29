import { useEffect, useState } from "react";
import { scoreColor } from "../../lib/theme.ts";
import type { GuruRadarData } from "../../lib/guruRadar/types.ts";
import { SectionLabel } from "../primitives";
import { GuruScoreRow } from "./GuruScoreRow.tsx";
import { guruReasoning } from "./guruReasoning.ts";

/** How each guru would rate the company. */
export function GuruScores({ guruData }: { guruData: GuruRadarData }) {
  const { gurus, radar } = guruData;
  const [open, setOpen] = useState<string | null>(null);
  const average = gurus.reduce((sum, g) => sum + g.score, 0) / gurus.length;

  // Bars start empty and fill once they are on screen
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setFilled(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <div>
      <SectionLabel title="Guru Scores" badge={<span className="value" style={{ color: scoreColor(average) }}>{average.toFixed(1)}/10</span>} />
      {gurus.map((guru, i) => (
        <GuruScoreRow
          key={guru.name}
          name={guru.name}
          score={guru.score}
          reasoning={guruReasoning(guru.name, radar)}
          isOpen={open === guru.name}
          onToggle={() => setOpen(o => o === guru.name ? null : guru.name)}
          filled={filled}
          delayMs={i * 50}
        />
      ))}
    </div>
  );
}
