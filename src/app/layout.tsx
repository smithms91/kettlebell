import type { Metadata } from "next";
import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { headerAccountFromCookies } from "@/auth/account-cookie";
import { PremiumCta } from "@/components/premium-cta";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/oswald";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "KettleClub — Kettlebell Training", template: "%s | KettleClub" },
  description: "Straightforward kettlebell sessions you can browse and follow at your own pace.",
};

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const headerAccount = await headerAccountFromCookies((await cookies()).getAll());
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main-content">Skip to content</a>
        <SiteHeader label={headerAccount?.label} photoUrl={headerAccount?.avatarUrl} />
        <main id="main-content" tabIndex={-1}>{children}</main>
        <PremiumCta />
        <SiteFooter />
      </body>
    </html>
  );
}
