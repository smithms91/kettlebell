import type { Metadata } from "next";
import { AccountSettings } from "@/components/account-profile";
import "../workout/workout.css";

export const metadata: Metadata = {
  title: "Profile",
  description: "Private sign-in, subscription, and billing details for your account.",
};

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ auth?: string }> }) {
  const { auth } = await searchParams;
  return (
    <div className="container interior-page workout-page">
      <header className="page-intro workout-intro">
        <div>
          <p className="eyebrow micro">Private</p>
          <h1>Profile<span className="accent">.</span></h1>
          <p>Your sign-in, subscription, and billing stay here. Only you can open this page. Your public profile is separate.</p>
        </div>
      </header>
      <AccountSettings authNotice={auth === "failed" ? "Sign-in didn’t finish. Please try again." : undefined} />
    </div>
  );
}
