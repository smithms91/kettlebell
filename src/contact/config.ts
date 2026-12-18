export type ContactConfig = {
  toEmail: string;
  fromEmail: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const regionPattern = /^[a-z]{2}(?:-[a-z]+)+-\d$/;

function trim(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

/** Mail stays closed until every server value is present. Callers must not describe which one is missing. */
export function readContactConfig(env: Record<string, string | undefined>): ContactConfig | undefined {
  const toEmail = trim(env.CONTACT_TO_EMAIL);
  const fromEmail = trim(env.SES_FROM_EMAIL);
  const region = trim(env.AWS_REGION);
  const accessKeyId = trim(env.AWS_ACCESS_KEY_ID);
  const secretAccessKey = trim(env.AWS_SECRET_ACCESS_KEY);
  if (!toEmail || !fromEmail || !region || !accessKeyId || !secretAccessKey) return;
  if (!emailPattern.test(toEmail) || toEmail.length > 254) return;
  if (!emailPattern.test(fromEmail) || fromEmail.length > 254) return;
  if (!regionPattern.test(region)) return;
  if (accessKeyId.length < 16 || accessKeyId.length > 128) return;
  if (secretAccessKey.length < 20 || secretAccessKey.length > 128) return;
  return { toEmail, fromEmail, region, accessKeyId, secretAccessKey };
}
