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
  const intro = (
    <header className="page-intro">
      <p className="eyebrow micro">{eyebrow}</p>
      <h1>{title}<span className="accent">.</span></h1>
      <p>{lead}</p>
    </header>
  );
  return (
    <div className="container interior-page info-page">
      {media ? (
        <div className="info-hero">
          <div className="info-hero-copy">
            {intro}
            <div className="info-copy">{children}</div>
          </div>
          {media}
        </div>
      ) : (
        <>
          {intro}
          <div className="info-copy">{children}</div>
        </>
      )}
      <Link className="secondary-link detail-end" href="/workouts">
        Browse workouts <ArrowRight size={18} aria-hidden="true" />
      </Link>
    </div>
  );
}
