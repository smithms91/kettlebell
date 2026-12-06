import type { Metadata } from "next";
import { SiteInfoPage } from "@/components/site-info-page";

export const metadata: Metadata = {
  title: "Contact",
  description: "How to reach the Iron & Intent team.",
};

export default function ContactPage() {
  return (
    <SiteInfoPage
      eyebrow="Company"
      title="Contact"
      lead="This is a placeholder contact page for the preview. A public email or form will land here before launch."
    >
      <section>
        <h2>Feedback</h2>
        <p>Use this space later for product questions, privacy requests, and partnership notes. For now, keep training in the library and builder.</p>
      </section>
    </SiteInfoPage>
  );
}
