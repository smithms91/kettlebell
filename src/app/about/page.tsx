import type { Metadata } from "next";
import { SiteInfoPage } from "@/components/site-info-page";

export const metadata: Metadata = {
  title: "About",
  description: "What KettleClub is and how a kettlebell session works.",
};

export default function AboutPage() {
  return (
    <SiteInfoPage
      eyebrow="KettleClub"
      title="About"
      lead="KettleClub is a kettlebell workout app. Browse exercises, build a session, and run the timer."
      media={
        <img
          className="info-photo"
          src="/about/friends-workout.jpg"
          alt="Three friends training with kettlebells in a garage, one holding a phone with a workout timer"
          width={1152}
          height={864}
        />
      }
    >
      <section>
        <h2>The idea</h2>
        <p>Browse a searchable exercise catalog, open ready-made sessions, or build your own workout with EMOM, For time, or Work/rest timers. No account is required to train.</p>
      </section>
      <section>
        <h2>Why KettleClub?</h2>
        <p>Find a kettlebell exercise, put the movements you want into a workout, and start the timer. Sign in when you want to save that workout and open it again. The free plan keeps four saved workouts.</p>
      </section>
    </SiteInfoPage>
  );
}
