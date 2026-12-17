"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { WorkoutProvider } from "@/auth/config";
import { ProviderButtons } from "@/components/sign-in-panel";

export function LoginChoices({ next, failed }: { next: string; failed?: boolean }) {
  const [view, setView] = useState<"checking" | "guest" | "off">("checking");
  const [providers, setProviders] = useState<WorkoutProvider[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/my-workouts", { cache: "no-store", signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error("unavailable");
      const body = await response.json();
      if (body.signedIn) {
        window.location.assign("/my-workouts");
        return;
      }
      if (!body.enabled || !Array.isArray(body.providers)) {
        setView("off");
        return;
      }
      setProviders(body.providers.filter((provider: unknown): provider is WorkoutProvider => provider === "google" || provider === "github"));
      setView("guest");
    }).catch(() => {
      if (!controller.signal.aborted) setView("off");
    });
    return () => controller.abort();
  }, []);

  if (view === "checking") return <div className="container login-page" aria-busy="true" />;
  if (view === "off") return (
    <div className="container login-page">
      <p>Sign-in is not available in this preview.</p>
    </div>
  );
  return (
    <div className="container login-page">
      {failed && <p className="workout-error" role="alert">Sign-in didn’t finish. Please try again.</p>}
      <form className="sign-in-actions" action="/auth/start" method="post">
        <ProviderButtons providers={providers} next={next} />
      </form>
    </div>
  );
}

export function LibrarySignIn({
  providers,
  from,
  disabled,
  notice,
  extra,
}: {
  providers: WorkoutProvider[];
  from: string;
  disabled?: boolean;
  notice?: string;
  extra?: string;
}) {
  return (
    <section className="workout-panel library-panel sign-in-panel">
      {notice && <p className="workout-error" role="alert">{notice}</p>}
      <p className="eyebrow micro">Account</p>
      <h2>Sign in to save workouts</h2>
      <p>Your saved workouts and favorites stay with your account. You can still train without signing in.</p>
      {extra && <p className="workout-error">{extra}</p>}
      <form className="sign-in-actions" action="/auth/start" method="post">
        <ProviderButtons providers={providers} from={from} disabled={disabled} />
      </form>
      <Link href="/workout/build" className="secondary-link">Back to builder</Link>
    </section>
  );
}
