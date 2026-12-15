export const maxDisplayNameLength = 48;
export const displayNameChanged = "iron-intent-display-name";

const controls = /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/;

export function missingAccountProfile(error: { code?: string; message?: string } | null) {
  return error?.code === "42P01" || error?.code === "PGRST205"
    || /account_profiles/.test(error?.message ?? "") && /schema cache|does not exist/i.test(error?.message ?? "");
}

/** A name saved on the account. Empty input clears it. Anything else invalid is undefined. */
export function parseDisplayName(value: unknown): string | null | undefined {
  if (typeof value !== "string") return;
  const name = value.trim().replace(/\s+/g, " ");
  if (!name) return null;
  if ([...name].length > maxDisplayNameLength || controls.test(name)) return;
  return name;
}
