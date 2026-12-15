"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function PremiumCta() {
  const pathname = usePathname();
  if (pathname === "/premium") return null;

  return (
    <section className="container premium-cta" aria-labelledby="premium-cta-title">
      <p className="eyebrow micro">Premium</p>
      <h2 id="premium-cta-title">Keep the one you’ll want next week.</h2>
      <p>Four saved workouts fit on the free plan. After that, a session that finally clicked has to go. Premium keeps the whole library.</p>
      <Link className="button button-primary" href="/premium">See Premium <ArrowRight size={19} aria-hidden="true" /></Link>
    </section>
  );
}
