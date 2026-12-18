"use client";

import { Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { MainNav } from "./main-nav";
import { SiteAccount } from "./site-account";
import { SiteBrand } from "./site-brand";

export function SiteHeader({ label, photoUrl }: { label?: string; photoUrl?: string }) {
  const pathname = usePathname();
  const menuId = useId();
  const [open, setOpen] = useState(false);

  useEffect(() => { setOpen(false); }, [pathname]);

  useEffect(() => {
    const header = document.querySelector(".site-header");
    if (!(header instanceof HTMLElement)) return;
    const sync = () => {
      document.documentElement.style.setProperty("--site-header-height", `${header.offsetHeight}px`);
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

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
      <div className="container header-inner">
        <SiteBrand />
        <div className="header-menu" id={menuId}>
          <MainNav />
        </div>
        <div className="header-tools">
          <SiteAccount label={label} photoUrl={photoUrl} navOpen={open} onAccountOpen={() => setOpen(false)} />
          <button
            type="button"
            className="header-menu-button"
            aria-expanded={open}
            aria-controls={menuId}
            aria-label={open ? "Close" : "Menu"}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />}
          </button>
        </div>
      </div>
    </header>
  );
}
