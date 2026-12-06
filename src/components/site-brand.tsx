import Link from "next/link";

export function SiteBrand() {
  return (
    <Link href="/" className="brand" aria-label="Iron & Intent home">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="m12 13-2-5c-.5-1.6.4-2.7 2-2.7h8c1.6 0 2.5 1.1 2 2.7l-2 5"/>
          <path d="M16 12c-5.3 0-9 4.2-9 9.2C7 25 10.4 27 16 27s9-2 9-5.8c0-5-3.7-9.2-9-9.2Z"/>
        </svg>
      </span>
      <span>IRON<span className="brand-amp"> &amp; </span>INTENT</span>
    </Link>
  );
}
