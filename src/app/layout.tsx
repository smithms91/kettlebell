import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PremiumCta } from "@/components/premium-cta";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/oswald";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Iron & Intent — Kettlebell Training", template: "%s | Iron & Intent" },
  description: "Straightforward kettlebell sessions you can browse and follow at your own pace.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main-content">Skip to content</a>
        <SiteHeader />
        <main id="main-content" tabIndex={-1}>{children}</main>
        <PremiumCta />
        <SiteFooter />
      </body>
    </html>
  );
}
