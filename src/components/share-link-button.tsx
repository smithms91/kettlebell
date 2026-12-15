"use client";

import { useState } from "react";
import type { ShareKind } from "@/workout/share";

export function ShareLinkButton({ kind, id, name, disabled }: { kind: ShareKind; id: string; name: string; disabled?: boolean }) {
  const [notice, setNotice] = useState("");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  async function share() {
    if (busy || disabled) return;
    setBusy(true);
    setNotice("");
    setFailed(false);
    try {
      const response = await fetch("/api/workout-shares", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, id }),
      });
      const result = await response.json().catch(() => undefined);
      if (!response.ok || typeof result?.path !== "string") {
        setFailed(true);
        setNotice(result?.error ?? "Couldn’t create a share link. Please try again.");
        return;
      }
      const url = new URL(result.path, window.location.origin).href;
      let copied = false;
      try {
        await navigator.clipboard.writeText(url);
        copied = true;
      } catch { /* Show the link when the browser blocks the clipboard. */ }
      setNotice(copied ? `Copied a private link to ${name}.` : url);
    } catch {
      setFailed(true);
      setNotice("Couldn’t create a share link. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="share-link">
      <button type="button" className="workout-control" aria-label={`Copy a private link to ${name}`} disabled={disabled || busy} onClick={() => void share()}>
        Copy link
      </button>
      {notice && <p className={failed ? "workout-error" : "draft-notice"} role={failed ? "alert" : "status"}>{notice}</p>}
    </div>
  );
}
