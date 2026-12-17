import type { Metadata } from "next";
import { safeReturnPath } from "@/auth/config";
import { LoginChoices } from "@/components/sign-in-choices";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to save workouts.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; auth?: string }> }) {
  const { next, auth } = await searchParams;
  return <LoginChoices next={safeReturnPath(next) ?? "/"} failed={auth === "failed"} />;
}