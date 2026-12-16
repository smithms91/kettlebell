import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { loadProfilePeople, loadPublicProfile } from "@/auth/load-public-profile";
import { profilePath } from "@/auth/public-id";

export async function ProfilePeoplePage({
  publicId,
  relation,
}: {
  publicId: string;
  relation: "followers" | "following";
}) {
  const loaded = await loadPublicProfile(publicId);
  if (loaded.status === "missing") notFound();
  if (loaded.status === "unavailable") {
    return (
      <div className="container interior-page">
        <h1>{relation === "followers" ? "Followers" : "Following"}</h1>
        <p>This list isn’t available right now.</p>
      </div>
    );
  }

  const name = loaded.profile.displayName ?? "Athlete";
  const people = await loadProfilePeople(loaded.profile.publicId, relation);
  const title = relation === "followers" ? "Followers" : "Following";
  const empty = relation === "followers" ? "No followers yet." : "Not following anyone yet.";

  return (
    <div className="container interior-page profile-page">
      <Link href={profilePath(loaded.profile.publicId)} className="secondary-link back-link">
        <ArrowLeft size={17} aria-hidden="true" /> {name}
      </Link>
      <header className="page-intro">
        <p className="eyebrow micro">{name}</p>
        <h1>{title}<span className="accent">.</span></h1>
      </header>
      {people === undefined ? <p>This list isn’t available right now.</p> : people.length ? (
        <ul className="profile-people">
          {people.map((person) => {
            const personName = person.displayName ?? "Athlete";
            return (
              <li key={person.publicId}>
                <Link className="profile-person" href={profilePath(person.publicId)}>
                  {person.avatarUrl
                    ? <img className="profile-avatar" src={person.avatarUrl} alt="" width={44} height={44} referrerPolicy="no-referrer" />
                    : <span className="profile-avatar profile-avatar-fallback" aria-hidden="true">{personName.slice(0, 1).toUpperCase()}</span>}
                  <span className="profile-person-name">{personName}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : <p>{empty}</p>}
    </div>
  );
}
