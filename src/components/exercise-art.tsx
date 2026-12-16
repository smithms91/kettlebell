import { ArrowDownToLine, ArrowDownUp, ArrowUpFromLine, Footprints, MoveDown, Scan, Shield, StretchHorizontal } from "lucide-react";
import type { ExerciseStill } from "@/data/exercise-stills";
import type { MovementPattern } from "@/data/exercise-types";

const icons = {
  hinge: ArrowDownUp,
  squat: ArrowDownToLine,
  pull: StretchHorizontal,
  push: ArrowUpFromLine,
  carry: Footprints,
  lunge: MoveDown,
  brace: Shield,
  other: Scan,
} satisfies Record<MovementPattern, typeof ArrowDownUp>;

export function ExerciseArt({ pattern, still }: { pattern: MovementPattern; still?: ExerciseStill }) {
  const Icon = icons[pattern];

  if (still) {
    return (
      <div className={`exercise-art has-still pattern-${pattern}`}>
        <img src={still.src} alt={still.alt} width={1152} height={864} />
      </div>
    );
  }

  return (
    <div className={`exercise-art pattern-${pattern}`} aria-hidden="true">
      <span className="micro art-label">{pattern === "other" ? "Movement" : pattern}</span>
      <span className="art-reticle"><Icon size={34} strokeWidth={1.5} /></span>
      <span className="art-cross">+</span>
    </div>
  );
}
