import type { Metadata } from "next";
import { ContactForm } from "@/components/contact-form";
import { SiteInfoPage } from "@/components/site-info-page";

export const metadata: Metadata = {
  title: "Contact",
  description: "Send a note to the KettleClub team.",
};

export default function ContactPage() {
  return (
    <SiteInfoPage
      eyebrow="Company"
      title="Contact"
      lead="Questions about the product, an account, or privacy can go here."
    >
      <section>
        <h2>Send a message</h2>
        <p>Name, email, and a short note are enough.</p>
        <ContactForm />
      </section>
    </SiteInfoPage>
  );
}
