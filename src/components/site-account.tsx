"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { displayNameChanged } from "@/auth/display-name";
import { safeReturnPath } from "@/auth/config";
import { isPublicId, profilePath } from "@/auth/public-id";

type HeaderAccount =
  | { status: "loading" | "guest" | "unavailable" }
  | { status: "signed-in"; label: string; avatarUrl?: string; publicId?: string };

export function SiteAccount({ navOpen = false, onAccountOpen }: {
  navOpen?: boolean;
  onAccountOpen?: () => void;
}) {
  const pathname = usePathname();
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [account, setAccount] = useState<HeaderAccount>({ status: "loading" });
  const [nameVersion, setNameVersion] = useState(0);
  const [returnPath, setReturnPath] = useState(pathname === "/login" ? "/" : pathname);

  useEffect(() => {
    function onNameChange() { setNameVersion((version) => version + 1); }
    window.addEventListener(displayNameChanged, onNameChange);
    return () => window.removeEventListener(displayNameChanged, onNameChange);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/my-workouts", { cache: "no-store", signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error("unavailable");
      const body = await response.json();
      if (!body.enabled) {
        setAccount({ status: "unavailable" });
        return;
      }
      if (!body.signedIn) {
        setAccount({ status: "guest" });
        return;
      }
      const email = typeof body.account?.email === "string" ? body.account.email : "";
      const name = typeof body.account?.name === "string" ? body.account.name : "";
      const displayName = typeof body.account?.displayName === "string" ? body.account.displayName : "";
      const avatarUrl = typeof body.account?.avatarUrl === "string" ? body.account.avatarUrl : undefined;
      const publicId = isPublicId(body.account?.publicId) ? body.account.publicId : undefined;
      setAccount({
        status: "signed-in",
        label: displayName || name || email || "Account",
        ...(avatarUrl ? { avatarUrl } : {}),
        ...(publicId ? { publicId } : {}),
      });
    }).catch(() => {
      if (!controller.signal.aborted) setAccount({ status: "guest" });
    });
    return () => controller.abort();
  }, [pathname, nameVersion]);

  useEffect(() => {
    setOpen(false);
    const current = `${window.location.pathname}${window.location.search}`;
    const next = window.location.pathname === "/login"
      ? (safeReturnPath(new URLSearchParams(window.location.search).get("next")) ?? "/")
      : (safeReturnPath(current) ?? "/");
    setReturnPath(next);
  }, [pathname]);

  useLayoutEffect(() => {
    if (navOpen) setOpen(false);
  }, [navOpen]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (account.status !== "signed-in") {
    const label = account.status === "loading" ? "…" : "Sign in";
    return (
      <div className="header-account-slot">
        <Link
          href={`/login?next=${encodeURIComponent(returnPath)}`}
          className="header-account header-account-signin header-account-desktop"
          aria-current={pathname === "/login" ? "page" : undefined}
        >
          {label}
        </Link>
      </div>
    );
  }

  const initial = account.label.slice(0, 1).toUpperCase();

  return (
    <div className="header-account-slot">
      <div className="header-account-menu header-account-desktop" ref={rootRef}>
        <button
          type="button"
          className="header-account-trigger"
          aria-expanded={open}
          aria-controls={menuId}
          aria-haspopup="menu"
          aria-label={`Account menu for ${account.label}`}
          onClick={() => {
            if (!open) onAccountOpen?.();
            setOpen((value) => !value);
          }}
        >
          {account.avatarUrl
            ? <img className="header-account-avatar" src={account.avatarUrl} alt="" width={36} height={36} referrerPolicy="no-referrer" />
            : <span className="header-account-avatar header-account-avatar-fallback" aria-hidden="true">{initial}</span>}
        </button>
        {open && (
          <div className="header-account-dropdown" id={menuId} role="menu">
            <p className="header-account-dropdown-label">{account.label}</p>
            <Link role="menuitem" href="/my-workouts" aria-current={pathname === "/my-workouts" ? "page" : pathname.startsWith("/my-workouts/") ? "location" : undefined} onClick={() => setOpen(false)}>My Workouts</Link>
            <Link role="menuitem" href="/my-workouts#favorites" onClick={() => setOpen(false)}>Favorites</Link>
            {account.publicId && <Link role="menuitem" href={profilePath(account.publicId)} aria-current={pathname === profilePath(account.publicId) ? "page" : pathname.startsWith(`${profilePath(account.publicId)}/`) ? "location" : undefined} onClick={() => setOpen(false)}>Profile</Link>}
            <Link role="menuitem" href="/history" aria-current={pathname === "/history" ? "page" : pathname.startsWith("/history/") ? "location" : undefined} onClick={() => setOpen(false)}>History</Link>
            <form action="/auth/sign-out" method="post">
              <button role="menuitem" type="submit">Log out</button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
