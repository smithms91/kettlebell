import type { Metadata } from "next";
import Link from "next/link";
import { SiteInfoPage } from "@/components/site-info-page";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How KettleClub handles browsing, local drafts, and future account data.",
};

export default function PrivacyPage() {
  return (
    <SiteInfoPage
      eyebrow="Legal"
      title="Privacy Policy"
      lead="This preview explains what the app stores today and what will stay private when accounts ship."
    >
      <section>
        <h2>Guest browsing</h2>
        <p>You can browse exercises, sample sessions, and the workout builder without creating an account. Pages load over the open web like any public site.</p>
      </section>
      <section>
        <h2>Browser drafts</h2>
        <p>Custom workouts you build may stay in this browser so you can reopen them. That draft is local to your device. It is not uploaded until you choose to save across devices after sign-in is available.</p>
      </section>
      <section>
        <h2>Accounts</h2>
        <p>When you sign in, named workouts and finished or ended sessions are stored for your account. Your public profile shows the display name, profile picture, follower counts, and completed workouts. Saved workouts and drafts stay private. Ended sessions stay off that page. If you copy a share link, anyone with that link can open that one workout or session. There is no feed. Favorites stay on your account and do not appear on your public profile.</p>
      </section>
      <section>
        <h2>Contact</h2>
        <p>Questions about this policy can go to the <Link href="/contact">Contact</Link> page. KettleClub is this kettlebell training library.</p>
        <p>The contact form uses Cloudflare Turnstile, covered by the <a href="https://www.cloudflare.com/turnstile-privacy-policy/">Turnstile Privacy Addendum</a>.</p>
      </section>
    </SiteInfoPage>
  );
}
