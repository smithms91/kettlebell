import type { Metadata } from "next";
import { loadPublicProfile } from "@/auth/load-public-profile";
import { ProfilePeoplePage } from "@/components/profile-people-page";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ publicId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { publicId } = await params;
  const loaded = await loadPublicProfile(publicId);
  const name = loaded.status === "ok" ? loaded.profile.displayName ?? "Athlete" : "Profile";
  return { title: `Following · ${name}`, description: `People ${name} follows.` };
}

export default async function FollowingPage({ params }: Props) {
  const { publicId } = await params;
  return <ProfilePeoplePage publicId={publicId} relation="following" />;
}
