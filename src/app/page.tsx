import { ArrowDown, ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { WorkoutCard } from "@/components/workout-card";
import { listWorkouts } from "@/data/workouts";

export default async function HomePage() {
  const workouts = await listWorkouts();

  return (
    <>
      <section className="hero" aria-labelledby="home-title">
        <div className="container hero-inner">
          <div className="hero-copy">
            <p className="eyebrow micro">The kettlebell workout library</p>
            <h1 id="home-title">One bell.<br/><em>Show up strong.</em></h1>
            <p className="hero-description">Straightforward kettlebell sessions for building strength and conditioning. Pick a workout and follow it at your own pace.</p>
            <div className="hero-actions">
              <Link className="button button-primary" href="/workouts">Explore workouts <ArrowRight size={19} aria-hidden="true" /></Link>
              <a className="secondary-link" href="#sample-sessions">Start a workout <ArrowDown size={16} aria-hidden="true" /></a>
            </div>
          </div>
          <div className="hero-visual" aria-hidden="true">
            <Image className="hero-image" src="/iron-bell.svg" alt="" fill preload sizes="(max-width: 720px) 100vw, 55vw" />
            <span className="visual-top micro"><span>IRON &amp; INTENT</span><span>FIG. 01</span></span>
            <span className="visual-bottom micro"><span>Kettlebell / Cast iron</span><span>01 — 01</span></span>
          </div>
        </div>
      </section>
      <section id="sample-sessions" className="container sessions" aria-labelledby="sessions-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow micro">Pre-made workouts</p>
            <h2 id="sessions-title">Start your first workout.</h2>
          </div>
          <Link className="secondary-link" href="/workouts">View all workouts <ArrowRight size={18} aria-hidden="true" /></Link>
        </div>
        <div className="workout-grid">
          {workouts.map((workout, index) => <WorkoutCard key={workout.slug} workout={workout} index={index} />)}
        </div>
      </section>
    </>
  );
}
