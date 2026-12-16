import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export function SiteInfoPage({
  eyebrow,
  title,
  lead,
  media,
  children,
}: {
  eyebrow: string;
  title: string;
  lead: string;
  media?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="container interior-page info-page">
      <div className={media ? "info-hero" : undefined}>
        <header className="page-intro">
          <p className="eyebrow micro">{eyebrow}</p>
          <h1>{title}<span className="accent">.</span></h1>
          <p>{lead}</p>
        </header>
        {media}
      </div>
      <div className="info-copy">{children}</div>
      <Link className="secondary-link detail-end" href="/workouts">
        Browse workouts <ArrowRight size={18} aria-hidden="true" />
      </Link>
    </div>
  );
}
