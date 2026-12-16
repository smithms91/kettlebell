import Link from "next/link";
import { SiteBrand } from "./site-brand";

const explore = [
  ["/", "Home"],
  ["/exercises", "Exercises"],
  ["/workouts", "Workouts"],
  ["/workout/build", "Build workout"],
] as const;

const company = [
  ["/about", "About"],
  ["/contact", "Contact"],
  ["/privacy", "Privacy Policy"],
  ["/terms", "Terms"],
] as const;

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="container footer-shell">
        <div className="footer-brand-block">
          <SiteBrand />
          <p>Straightforward kettlebell sessions. Browse, build, and train without creating an account.</p>
        </div>
        <nav className="footer-nav" aria-label="Footer">
          <div>
            <p className="micro footer-heading">Explore</p>
            <ul>
              {explore.map(([href, label]) => (
                <li key={href}><Link href={href}>{label}</Link></li>
              ))}
            </ul>
          </div>
          <div>
            <p className="micro footer-heading">Company</p>
            <ul>
              {company.map(([href, label]) => (
                <li key={href}><Link href={href}>{label}</Link></li>
              ))}
            </ul>
          </div>
        </nav>
      </div>
      <div className="container footer-legal">
        <p>© {year} KettleClub. All rights reserved.</p>
        <nav className="footer-legal-links" aria-label="Legal">
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms</Link>
        </nav>
      </div>
    </footer>
  );
}
