"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { MainNav } from "./main-nav";
import { SiteAccount } from "./site-account";
import { SiteBrand } from "./site-brand";

export function SiteHeader() {
  const pathname = usePathname();
  const menuId = useId();
  const [open, setOpen] = useState(false);

  useEffect(() => { setOpen(false); }, [pathname]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <header className={open ? "site-header menu-open" : "site-header"}>
      <Link className="premium-banner" href="/premium" aria-current={pathname === "/premium" ? "page" : undefined}>
        <span>Premium</span>
        <span className="premium-banner-detail">Unlimited saved workouts</span>
      </Link>
      <div className="container header-inner">
        <SiteBrand />
        <button
          type="button"
          className="header-menu-button"
          aria-expanded={open}
          aria-controls={menuId}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "Close" : "Menu"}
        </button>
        <div className="header-menu" id={menuId}>
          <MainNav />
          <SiteAccount />
        </div>
      </div>
    </header>
  );
}
