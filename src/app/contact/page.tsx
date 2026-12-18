import type { Metadata } from "next";
import { ContactForm } from "@/components/contact-form";
import { SiteInfoPage } from "@/components/site-info-page";
import { issueContactPass } from "@/contact/pass";
import { readTurnstileConfig } from "@/contact/turnstile";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contact",
  description: "Send a note to the KettleClub team.",
};

export default function ContactPage() {
  const turnstile = readTurnstileConfig(process.env);
  const opened = turnstile ? issueContactPass(turnstile.secretKey) : "";
  return (
    <SiteInfoPage
      eyebrow="Company"
      title="Contact"
      lead="Questions about the product, an account, or privacy can go here."
    >
      <section>
        <h2>Send a message</h2>
        <p>Choose a subject, then leave your name, email, and a short note.</p>
        <ContactForm siteKey={turnstile?.siteKey ?? ""} opened={opened} />
      </section>
    </SiteInfoPage>
  );
}
