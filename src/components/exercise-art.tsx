import { ArrowDownToLine, ArrowDownUp, ArrowUpFromLine, Footprints, MoveDown, Scan, Shield, StretchHorizontal } from "lucide-react";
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

export function ExerciseArt({ pattern }: { pattern: MovementPattern }) {
  const Icon = icons[pattern];

  return (
    <div className={`exercise-art pattern-${pattern}`} aria-hidden="true">
      <span className="micro art-label">{pattern === "other" ? "Movement" : pattern}</span>
      <span className="art-reticle"><Icon size={34} strokeWidth={1.5} /></span>
      <span className="art-cross">+</span>
    </div>
  );
}
