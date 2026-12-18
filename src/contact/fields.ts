export const contactSubjects = [
  "Feedback",
  "Found a bug",
  "Account or billing",
  "Partnership",
  "Something else",
] as const;

export type ContactSubject = (typeof contactSubjects)[number];

export type ContactMessage = {
  subject: ContactSubject;
  name: string;
  email: string;
  message: string;
};

export const contactFieldError = "Choose a subject, and enter your name, email, and a message.";
export const contactEmailError = "Enter a valid email address.";
export const contactLengthError = "Keep the message under 2000 characters.";

const emailPattern = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

export function parseContactFields(payload: unknown):
  | { ok: true; message: ContactMessage; honeypot: boolean }
  | { ok: false; error: string } {
  if (!payload || typeof payload !== "object") return { ok: false, error: contactFieldError };
  const record = payload as Record<string, unknown>;
  const subject = contactSubjects.find((item) => item === record.subject);
  const name = cleanLine(record.name, 80);
  const email = cleanLine(record.email, 254);
  const message = cleanMessage(record.message);
  const honeypot = honeypotFilled(record.fax);
  if (typeof record.message === "string" && record.message.trim().length > 2000) {
    return { ok: false, error: contactLengthError };
  }
  if (!subject || !name || !email || !message) return { ok: false, error: contactFieldError };
  if (!emailPattern.test(email)) return { ok: false, error: contactEmailError };
  return { ok: true, message: { subject, name, email, message }, honeypot };
}

function honeypotFilled(value: unknown) {
  if (typeof value === "string") return value.trim().length > 0;
  return value != null && value !== "";
}

function cleanLine(value: unknown, max: number) {
  if (typeof value !== "string") return;
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  if (!cleaned || cleaned.length > max) return;
  return cleaned;
}

function cleanMessage(value: unknown) {
  if (typeof value !== "string") return;
  const cleaned = value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim();
  if (!cleaned || cleaned.length > 2000) return;
  return cleaned;
}
