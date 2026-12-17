import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { safeReturnPath } from "@/auth/config";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to save workouts.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; auth?: string }> }) {
  const { next, auth } = await searchParams;
  const url = new URL(safeReturnPath(next) ?? "/", "http://local.invalid");
  url.searchParams.set("signin", "1");
  if (auth === "failed") url.searchParams.set("auth", "failed");
  redirect(`${url.pathname}${url.search}`);
}
