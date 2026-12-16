import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { loadProfileWorkouts } from "@/auth/load-community-workouts";
import { getExerciseSource } from "@/data/exercises";
import { profilePath } from "@/auth/public-id";
import type { CSSProperties } from "react";
import { ProfileFollow, ProfileHeading, ProfileShare } from "@/components/profile-follow";
import { ProfileMembership } from "@/components/profile-membership";
import { loadPublicProfile } from "@/auth/load-public-profile";
import { formatProfileDuration } from "@/workout/profile-totals";

export const dynamic = "force-dynamic";

const profileDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "America/New_York",
});

export async function generateMetadata({ params }: { params: Promise<{ publicId: string }> }): Promise<Metadata> {
  const { publicId } = await params;
  const loaded = await loadPublicProfile(publicId);
  const name = loaded.status === "ok" ? loaded.profile.displayName ?? "Athlete" : "Profile";
  return {
    title: name,
    description: `Public kettlebell profile for ${name}. Public workouts, completed history, and followers.`,
  };
}

export default async function PublicProfilePage({ params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params;
  const loaded = await loadPublicProfile(publicId);
  if (loaded.status === "missing") notFound();
  if (loaded.status === "unavailable") {
    return (
      <div className="container interior-page">
        <h1>Profile</h1>
        <p>This profile isn’t available right now.</p>
      </div>
    );
  }

  const { profile } = loaded;
  const [publicWorkouts, catalog] = await Promise.all([
    loadProfileWorkouts(profile.publicId),
    getExerciseSource().list().catch(() => []),
  ]);
  const exerciseNames = new Map(catalog.map((exercise) => [exercise.id, exercise.name]));
  const name = profile.displayName ?? "Athlete";
  const initial = name.slice(0, 1).toUpperCase();
  return (
    <div className="container interior-page profile-page">
      <header className="profile-head">
        {profile.avatarUrl
          ? <img className="profile-avatar" src={profile.avatarUrl} alt="" width={72} height={72} referrerPolicy="no-referrer" />
          : <span className="profile-avatar profile-avatar-fallback" aria-hidden="true">{initial}</span>}
        <div className="profile-identity">
          <p className="eyebrow micro">Profile</p>
          <ProfileHeading name={name} premium={profile.premium} />
          {profile.isOwner && <ProfileMembership />}
        </div>
        <ProfileShare name={name} path={profilePath(profile.publicId)} />
      </header>
      <ProfileFollow publicId={profile.publicId} />
      <dl className="detail-stats">
        <div>
          <dt>Followers</dt>
          <dd>{profile.followers.toLocaleString("en-US")}</dd>
        </div>
        <div>
          <dt>Following</dt>
          <dd>{profile.following.toLocaleString("en-US")}</dd>
        </div>
        <div>
          <dt>Completed</dt>
          <dd>{profile.completed.toLocaleString("en-US")}</dd>
        </div>
      </dl>
      <dl className="detail-stats">
        <div>
          <dt>Total reps</dt>
          <dd>{profile.totalReps.toLocaleString("en-US")}</dd>
        </div>
        {profile.volumeLb !== null && (
          <div>
            <dt>Volume</dt>
            <dd>{profile.volumeLb.toLocaleString("en-US")} lb</dd>
          </div>
        )}
      </dl>
      <section className="profile-recent-section" aria-labelledby="public-workouts">
        <h2 id="public-workouts">Public workouts</h2>
        {publicWorkouts.length ? (
          <ul className="profile-recent">
            {publicWorkouts.map((workout) => {
              const split = workout.exerciseIds.length > 10;
              const movementStyle = split
                ? { "--movement-rows": String(Math.ceil(workout.exerciseIds.length / 2)) } as CSSProperties
                : undefined;
              return (
                <li key={workout.workoutId}>
                  <Link className="profile-workout" href={`/workouts/member/${profile.publicId}/${workout.workoutId}`}>
                    <span className="profile-workout-name">{workout.name}</span>
                    {workout.formatLabel && <span className="profile-workout-format">{workout.formatLabel}</span>}
                    {workout.exerciseIds.length > 0 && (
                      <ul className={split ? "profile-workout-moves profile-workout-moves-split" : "profile-workout-moves"} style={movementStyle}>
                        {workout.exerciseIds.map((id, index) => (
                          <li key={`${id}-${index}`}>
                            <span>{exerciseNames.get(id) ?? "Movement"}</span>
                            {workout.targets[index] && <span>{workout.targets[index]}</span>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : <p>No public workouts yet.</p>}
      </section>
      <section className="profile-recent-section" aria-labelledby="recent-workouts">
        <h2 id="recent-workouts">Completed history</h2>
        {profile.recent.length ? (
          <ul className="profile-recent">
            {profile.recent.map((workout, index) => (
              <li key={`${workout.completedAt}-${index}`}>
                <span>{workout.name}</span>
                <span>{formatProfileDuration(workout.elapsedSeconds)}</span>
                <time dateTime={workout.completedAt}>{profileDate.format(new Date(workout.completedAt))}</time>
              </li>
            ))}
          </ul>
        ) : <p>No completed workouts yet.</p>}
      </section>
    </div>
  );
}
