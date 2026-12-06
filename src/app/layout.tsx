import type { Metadata } from "next";
import type { ReactNode } from "react";
import { MainNav } from "@/components/main-nav";
import { SiteAccount } from "@/components/site-account";
import { SiteBrand } from "@/components/site-brand";
import { SiteFooter } from "@/components/site-footer";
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
        <header className="site-header">
          <div className="container header-inner">
            <SiteBrand />
            <MainNav />
            <SiteAccount />
          </div>
        </header>
        <main id="main-content" tabIndex={-1}>{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
