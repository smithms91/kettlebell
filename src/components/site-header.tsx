"use client";

import { Menu } from "lucide-react";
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
      <div className="container header-inner">
        <SiteBrand />
        <button
          type="button"
          className="header-menu-button"
          aria-expanded={open}
          aria-controls={menuId}
          aria-label={open ? "Close" : "Menu"}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "Close" : <Menu aria-hidden="true" size={20} />}
        </button>
        <div className="header-menu" id={menuId}>
          <MainNav />
          <SiteAccount />
        </div>
      </div>
    </header>
  );
}
