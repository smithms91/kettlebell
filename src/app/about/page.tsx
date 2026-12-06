import type { Metadata } from "next";
import { SiteInfoPage } from "@/components/site-info-page";

export const metadata: Metadata = {
  title: "About",
  description: "What Iron & Intent is building for kettlebell training.",
};

export default function AboutPage() {
  return (
    <SiteInfoPage
      eyebrow="Company"
      title="About"
      lead="Iron & Intent is a guest-first kettlebell library for finding movements and running focused sessions."
    >
      <section>
        <h2>The idea</h2>
        <p>Browse a searchable exercise catalog, open ready-made sessions, or build your own workout with EMOM, For time, or Work/rest timers. No account is required to train.</p>

      </section>
      <section>
        <h2>What comes next</h2>
        <p>Optional sign-in will let you save named workouts and reopen them on another device. The public catalog and timers stay open either way.</p>
      </section>
    </SiteInfoPage>
  );
}
