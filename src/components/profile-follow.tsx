"use client";

import { Share2, Star } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

type View = "loading" | "guest" | "owner" | "ready" | "error";

export function ProfileHeading({ name, premium }: { name: string; premium: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    const node = heading.current;
    if (!node) return;
    const fit = () => {
      const label = node.querySelector(".profile-name");
      if (!label) return;
      node.style.fontSize = "";
      let size = Number.parseFloat(getComputedStyle(node).fontSize);
      if (!Number.isFinite(size)) return;
      const overflows = () => label.scrollWidth > label.clientWidth + 1;
      while (overflows() && size > 14) {
        size = Math.max(14, size - 1);
        node.style.fontSize = `${size}px`;
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(node);
    return () => observer.disconnect();
  }, [name, premium]);

  return (
    <h1 ref={heading}>
      <span className="profile-name">{name}</span>
      {premium && (
        <span className="profile-premium" title="Premium">
          <Star aria-hidden="true" size={22} fill="currentColor" />
          <span className="visually-hidden">Premium</span>
        </span>
      )}
    </h1>
  );
}

export function ProfileShare({ name, path }: { name: string; path: string }) {
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(new URL(path, window.location.origin).href);
      setNotice("Copied");
    } catch {
      setNotice("Couldn’t copy the link.");
    }
  }

  return (
    <div className="profile-share">
      <button type="button" className="profile-share-button" aria-label={`Copy link to ${name}'s profile`} onClick={() => void copy()}>
        <Share2 size={18} aria-hidden="true" />
      </button>
      {notice && <p className="profile-share-note" role="status">{notice}</p>}
    </div>
  );
}

export function ProfileFollow({ publicId }: { publicId: string }) {
  const router = useRouter();
  const [view, setView] = useState<View>("loading");
  const [follows, setFollows] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/profile?publicId=${publicId}`, { cache: "no-store", signal: controller.signal }).then(async (response) => {
      const body = await response.json().catch(() => undefined);
      if (!response.ok) {
        setView("error");
        return;
      }
      if (!body?.signedIn) {
        setView("guest");
        return;
      }
      if (body.isOwner) {
        setView("owner");
        return;
      }
      setFollows(body.viewerFollows === true);
      setView("ready");
    }).catch(() => {
      if (!controller.signal.aborted) setView("error");
    });
    return () => controller.abort();
  }, [publicId]);

  async function toggle() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/profile-follow", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ publicId, follow: !follows }),
      });
      const body = await response.json().catch(() => undefined);
      if (!response.ok) {
        setError(typeof body?.error === "string" ? body.error : "Couldn’t update that follow. Please try again.");
        return;
      }
      setFollows((current) => !current);
      router.refresh();
    } catch {
      setError("Couldn’t update that follow. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="profile-actions">
      {view === "guest" && <Link className="button button-primary" href="/my-workouts">Sign in to follow</Link>}
      {view === "owner" && <p><Link href="/my-workouts">Edit your name</Link></p>}
      {view === "ready" && (
        <button type="button" className="button button-primary" disabled={busy} onClick={() => void toggle()}>
          {follows ? "Unfollow" : "Follow"}
        </button>
      )}
      {view === "error" && <p>Follow isn’t available right now.</p>}
      {error && <p className="workout-error" role="alert">{error}</p>}
    </div>
  );
}
