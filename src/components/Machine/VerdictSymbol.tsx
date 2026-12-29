import type { VerdictKey } from "../../lib/types.ts";
import bell from "../../assets/symbol-bell.png";
import cherry from "../../assets/symbol-cherry.png";
import gem from "../../assets/symbol-gem.png";
import horseshoe from "../../assets/symbol-horseshoe.png";
import lemon from "../../assets/symbol-lemon.png";
import skull from "../../assets/symbol-skull.png";
import { VERDICT_SYMBOL } from "./verdictSymbol.ts";
import type { SymbolName } from "./verdictSymbol.ts";

const ART: Record<SymbolName, string> = { gem, cherry, horseshoe, bell, lemon, skull };

/** The detailed drawing of a reel symbol. Decorative, and sharpest at multiples of 32px. */
export function SymbolArt({ name, className }: { name: SymbolName; className?: string }) {
  return <img src={ART[name]} alt="" width={32} height={32} draggable={false} className={`symbol-art ${className ?? ""}`} />;
}

export function VerdictSymbol({ verdict, className }: { verdict: VerdictKey; className?: string }) {
  return <SymbolArt name={VERDICT_SYMBOL[verdict]} className={className} />;
}
