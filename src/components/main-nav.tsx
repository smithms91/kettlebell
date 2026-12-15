"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  ["/", "Home"],
  ["/exercises", "Exercises"],
  ["/workouts", "Workouts"],
  ["/workout/build", "Build workout"],
  ["/premium", "Premium"],
] as const;

export function MainNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Main navigation">
      {links.map(([href, label]) => (
        <Link key={href} href={href} aria-current={pathname === href ? "page" : pathname.startsWith(`${href}/`)
          || (href === "/workout/build" && pathname === "/workout/run")
          || (href === "/workouts" && pathname.startsWith("/workout/run/")) ? "location" : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
