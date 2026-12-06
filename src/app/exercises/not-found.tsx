import { ArrowRight } from "lucide-react";
import Link from "next/link";

export default function ExerciseNotFound() {
  return (
    <div className="container interior-page missing-page">
      <header className="page-intro">
        <p className="eyebrow micro">404 / Off the rack</p>
        <h1>Exercise not found<span className="accent">.</span></h1>
        <p>This exercise isn’t available in the catalog. You can still browse all available movements.</p>
      </header>
      <Link className="button button-primary" href="/exercises">Back to exercises <ArrowRight size={19} aria-hidden="true" /></Link>
    </div>
  );
}
