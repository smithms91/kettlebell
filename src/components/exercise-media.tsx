import { ImageIcon, Video } from "lucide-react";

export function ExerciseMedia() {
  return (
    <div className="exercise-media">
      <div><Video size={18} aria-hidden="true" /><span>Demo not yet available</span></div>
      <div><ImageIcon size={18} aria-hidden="true" /><span>Muscle diagram not yet available</span></div>
    </div>
  );
}
