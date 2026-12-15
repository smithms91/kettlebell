"use client";

import { useEffect, useState } from "react";

/** Renewal or cancellation line for the signed-in owner. Guests never receive it. */
export function ProfileMembership() {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/membership", { cache: "no-store", signal: controller.signal }).then(async (response) => {
      if (!response.ok) return;
      const body: unknown = await response.json();
      if (!body || typeof body !== "object") return;
      const record = body as { premium?: unknown; message?: unknown };
      if (record.premium === true && typeof record.message === "string") setMessage(record.message);
    }).catch(() => {});
    return () => controller.abort();
  }, []);

  if (!message) return null;
  return <p className="profile-membership">{message}</p>;
}
