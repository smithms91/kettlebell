"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { profilePath } from "@/auth/public-id";

type View = "loading" | "guest" | "owner" | "ready" | "error";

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
      {view === "owner" && (
        <p>This is your public profile. Share <span className="profile-link">{profilePath(publicId)}</span>. <Link href="/my-workouts">Edit your name</Link>.</p>
      )}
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
