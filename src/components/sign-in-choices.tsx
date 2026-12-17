"use client";

import Link from "next/link";
import type { WorkoutProvider } from "@/auth/config";
import { ProviderButtons } from "@/components/sign-in-panel";

export function LibrarySignIn({
  providers,
  from,
  next,
  disabled,
  notice,
  extra,
}: {
  providers: WorkoutProvider[];
  from: string;
  next?: string;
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
        <ProviderButtons providers={providers} from={from} next={next} disabled={disabled} />
      </form>
      <Link href="/workout/build" className="secondary-link">Back to builder</Link>
    </section>
  );
}
