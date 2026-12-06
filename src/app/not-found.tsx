import { ArrowRight } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container interior-page missing-page">
      <header className="page-intro">
        <p className="eyebrow micro">404 / Off the rack</p>
        <h1>Page not found<span className="accent">.</span></h1>
        <p>This workout or page isn’t in the library. You can still browse all available sample sessions.</p>
      </header>
      <Link className="button button-primary" href="/workouts">Back to workouts <ArrowRight size={19} aria-hidden="true" /></Link>
    </div>
  );
}
