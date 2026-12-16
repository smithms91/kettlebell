export const publicIdPattern = /^[a-z0-9]{12}$/;

export function isPublicId(value: unknown): value is string {
  return typeof value === "string" && publicIdPattern.test(value);
}

export function newPublicId() {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function profilePath(publicId: string) {
  return `/profile/${publicId}`;
}

export function profileFollowersPath(publicId: string) {
  return `/profile/${publicId}/followers`;
}

export function profileFollowingPath(publicId: string) {
  return `/profile/${publicId}/following`;
}
