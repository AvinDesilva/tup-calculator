import { Reels } from "../Machine";
import type { ReelFace } from "../Machine";

interface ReelUnitProps {
  faces: [ReelFace, ReelFace, ReelFace];
  spinning: boolean;
}

/** The reels in their brass frame. */
export function ReelUnit({ faces, spinning }: ReelUnitProps) {
  return <div className="reel-unit"><div className="reel-box"><Reels faces={faces} spinning={spinning} /></div></div>;
}
