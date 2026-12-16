"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type Banner = {
  variant: "home" | "exercises" | "site";
  eyebrow: string;
  title: string;
  body: string;
  action: string;
};

function bannerFor(pathname: string): Banner {
  if (pathname === "/") {
    return {
      variant: "home",
      eyebrow: "Upgrade now",
      title: "Keep the one you’ll want next week.",
      body: "Four saved workouts fit on the free plan. After that, a session that finally clicked has to go. Premium keeps the whole library.",
      action: "See Premium",
    };
  }
  if (pathname === "/exercises") {
    return {
      variant: "exercises",
      eyebrow: "Want to support",
      title: "Help keep the catalog free.",
      body: "Every exercise stays open to browse. Premium is early access: a way to support the project while the membership is still being built.",
      action: "Support the project",
    };
  }
  return {
    variant: "site",
    eyebrow: "Membership",
    title: "The free plan stays free.",
    body: "Browsing and training stay open. When four saved workouts is the limit you notice, membership removes that cap.",
    action: "See the membership",
  };
}

export function PremiumCta() {
  const pathname = usePathname();
  if (pathname === "/premium") return null;
  const banner = bannerFor(pathname);

  return (
    <section className={`container premium-cta premium-cta-${banner.variant}`} aria-labelledby="premium-cta-title">
      <p className="eyebrow micro">{banner.eyebrow}</p>
      <h2 id="premium-cta-title">{banner.title}</h2>
      <p>{banner.body}</p>
      <Link className="button button-primary" href="/premium">{banner.action} <ArrowRight size={19} aria-hidden="true" /></Link>
    </section>
  );
}
