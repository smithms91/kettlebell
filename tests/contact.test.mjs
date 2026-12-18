import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readContactConfig } from "../src/contact/config.ts";
import { contactSameOrigin } from "../src/contact/origin.ts";
import { contactEmailInput } from "../src/contact/email.ts";
import { parseContactFields } from "../src/contact/fields.ts";
import { contactPassAccepted, issueContactPass } from "../src/contact/pass.ts";
import { resetContactAttempts } from "../src/contact/rate-limit.ts";
import { submitContact } from "../src/contact/submit.ts";
import { readTurnstileConfig } from "../src/contact/turnstile.ts";

describe("contact form", { concurrency: false }, () => {

const env = {
  CONTACT_TO_EMAIL: "inbox@example.com",
  SES_FROM_EMAIL: "hello@example.com",
  AWS_REGION: "us-east-1",
  AWS_ACCESS_KEY_ID: "AKIAIOSFODNN7EXAMPLE",
  AWS_SECRET_ACCESS_KEY: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
};
const turnstile = {
  TURNSTILE_SITE_KEY: "0x4AAAAAAATestSiteKey00",
  TURNSTILE_SECRET_KEY: "0x4AAAAAAATestSecretKey00",
};
const ready = { ...env, ...turnstile };
const now = 1_700_000_000_000;

const note = {
  subject: "Found a bug",
  name: "Ada Lovelace",
  email: "ada@example.com",
  message: "The swing timer skipped a round.",
};

function payload(ageMs = 5_000, token = "token-from-the-widget") {
  return {
    ...note,
    opened: issueContactPass(turnstile.TURNSTILE_SECRET_KEY, now - ageMs),
    turnstileToken: token,
  };
}

const accept = async () => true;

test("the form accepts its own host and rejects another site", () => {
  assert.equal(contactSameOrigin("http://127.0.0.1:3000", "127.0.0.1:3000"), true);
  assert.equal(contactSameOrigin("http://127.0.0.1:3000", "localhost:3000"), true);
  assert.equal(contactSameOrigin("https://kettleclub.fit", "kettleclub.fit"), true);
  assert.equal(contactSameOrigin("https://kettleclub.fit", "kettleclub.fit, internal"), true);
  assert.equal(contactSameOrigin("https://evil.example", "kettleclub.fit"), false);
  assert.equal(contactSameOrigin(null, "kettleclub.fit"), false);
});

test("turnstile stays closed until both keys are present", () => {
  assert.equal(readTurnstileConfig({}), undefined);
  assert.equal(readTurnstileConfig({ ...turnstile, TURNSTILE_SECRET_KEY: " " }), undefined);
  assert.equal(readTurnstileConfig({ ...turnstile, TURNSTILE_SITE_KEY: "short" }), undefined);
  assert.equal(readTurnstileConfig(turnstile).siteKey, turnstile.TURNSTILE_SITE_KEY);
});

test("a pass has to be a few seconds old and signed", () => {
  const secret = turnstile.TURNSTILE_SECRET_KEY;
  assert.equal(contactPassAccepted(issueContactPass(secret, now - 5_000), secret, now), true);
  assert.equal(contactPassAccepted(issueContactPass(secret, now - 500), secret, now), false);
  assert.equal(contactPassAccepted(issueContactPass(secret, now - 5_000), "other-secret-value-000000", now), false);
  const forged = issueContactPass(secret, now - 5_000).replace(".", ".x");
  assert.equal(contactPassAccepted(forged, secret, now), false);
});

test("mail stays closed until every value is present", () => {
  assert.equal(readContactConfig({}), undefined);
  for (const key of Object.keys(env)) {
    assert.equal(readContactConfig({ ...env, [key]: "  " }), undefined);
  }
  assert.equal(readContactConfig({ ...env, AWS_REGION: "east" }), undefined);
  assert.equal(readContactConfig({ ...env, SES_FROM_EMAIL: "not-an-email" }), undefined);
  const config = readContactConfig(env);
  assert.equal(config.toEmail, "inbox@example.com");
  assert.equal(config.fromEmail, "hello@example.com");
  assert.equal(config.region, "us-east-1");
});

test("the note needs a subject, a name, a real email, and a message", () => {
  assert.equal(parseContactFields({}).ok, false);
  assert.equal(parseContactFields({ name: "Ada", email: "ada@example.com", message: "Hi" }).error, "Choose a subject, and enter your name, email, and a message.");
  assert.equal(parseContactFields({ ...note, subject: "Spam the inbox" }).ok, false);
  assert.equal(parseContactFields({ ...note, name: "  " }).error, "Choose a subject, and enter your name, email, and a message.");
  assert.equal(parseContactFields({ ...note, email: "ada" }).error, "Enter a valid email address.");
  assert.equal(parseContactFields({ ...note, message: "x".repeat(2001) }).error, "Keep the message under 2000 characters.");
  const parsed = parseContactFields({ ...note, fax: "  " });
  assert.equal(parsed.ok, true);
  assert.equal(parsed.message.subject, "Found a bug");
  assert.equal(parsed.honeypot, false);
  assert.equal(parseContactFields({ ...note, fax: "https://spam.example" }).honeypot, true);
});

test("the outbound note goes to the configured inbox and does not repeat it in the body", () => {
  const config = readContactConfig(env);
  const input = contactEmailInput(config, note);
  assert.deepEqual(input.Destination.ToAddresses, ["inbox@example.com"]);
  assert.equal(input.Source, "hello@example.com");
  assert.deepEqual(input.ReplyToAddresses, ["ada@example.com"]);
  assert.equal(input.Message.Body.Text.Data.includes("inbox@example.com"), false);
  assert.equal(input.Message.Body.Text.Data.includes("Ada Lovelace"), true);
  assert.equal(input.Message.Body.Text.Data.includes("Found a bug"), true);
  assert.equal(input.Message.Subject.Data, "KettleClub contact: Found a bug");
});

test("a missing mail setup fails without naming the setup", async () => {
  resetContactAttempts();
  const result = await submitContact({ payload: note, ip: "203.0.113.10" }, {}, async () => {
    throw new Error("mailer should not run");
  });
  assert.equal(result.status, 503);
  const body = JSON.stringify(result.body);
  assert.equal(body.includes("CONTACT_TO_EMAIL"), false);
  assert.equal(body.includes("SES_"), false);
  assert.equal(body.includes("AWS_"), false);
  assert.equal(body.includes("inbox@example.com"), false);
  assert.equal(body.includes("TURNSTILE"), false);
  assert.equal(result.body.error, "Couldn’t send that message. Please try again.");
});

test("missing turnstile keys fail closed without naming them", async () => {
  resetContactAttempts();
  let checks = 0;
  const result = await submitContact({ payload: payload(), ip: "203.0.113.15", now }, env, async () => {
    throw new Error("mailer should not run");
  }, async () => {
    checks += 1;
    return true;
  });
  assert.equal(result.status, 503);
  assert.equal(checks, 0);
  const body = JSON.stringify(result.body);
  assert.equal(body.includes("TURNSTILE"), false);
  assert.equal(body.includes(turnstile.TURNSTILE_SECRET_KEY), false);
  assert.equal(result.body.error, "Couldn’t send that message. Please try again.");
});

test("a submit without a valid turnstile token is rejected", async () => {
  resetContactAttempts();
  let checks = 0;
  const missing = await submitContact({ payload: payload(5_000, ""), ip: "203.0.113.16", now }, ready, async () => {
    throw new Error("mailer should not run");
  }, async () => {
    checks += 1;
    return true;
  });
  assert.equal(missing.status, 503);
  assert.equal(checks, 0);
  assert.equal(missing.body.error, "Couldn’t send that message. Please try again.");

  const rejected = await submitContact({ payload: payload(), ip: "203.0.113.17", now }, ready, async () => {
    throw new Error("mailer should not run");
  }, async () => false);
  assert.equal(rejected.status, 503);
  assert.equal(JSON.stringify(rejected.body).includes("TURNSTILE"), false);
  assert.equal(JSON.stringify(rejected.body).includes("inbox@example.com"), false);
});

test("a note that arrives too fast is rejected", async () => {
  resetContactAttempts();
  let checks = 0;
  const result = await submitContact({ payload: payload(500), ip: "203.0.113.18", now }, ready, async () => {
    throw new Error("mailer should not run");
  }, async () => {
    checks += 1;
    return true;
  });
  assert.equal(result.status, 503);
  assert.equal(checks, 0);
  assert.equal(result.body.error, "Couldn’t send that message. Please try again.");
});

test("a valid note is handed to the mailer once", async () => {
  resetContactAttempts();
  let calls = 0;
  const result = await submitContact({ payload: payload(), ip: "203.0.113.11", now }, ready, async (config, message) => {
    calls += 1;
    assert.equal(config.toEmail, "inbox@example.com");
    assert.equal(message.subject, "Found a bug");
    assert.equal(message.email, "ada@example.com");
  }, accept);
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { ok: true });
  assert.equal(calls, 1);
  assert.equal(JSON.stringify(result.body).includes("inbox@example.com"), false);
});

test("a filled honeypot looks successful and sends nothing", async () => {
  resetContactAttempts();
  let calls = 0;
  const result = await submitContact({
    payload: { ...payload(), fax: "filled" },
    ip: "203.0.113.12",
    now,
  }, ready, async () => {
    calls += 1;
  }, async () => {
    throw new Error("verifier should not run");
  });
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, { ok: true });
  assert.equal(calls, 0);
});

test("the same address cannot send in a burst", async () => {
  resetContactAttempts();
  const ip = "203.0.113.13";
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const result = await submitContact({ payload: payload(), ip, now }, ready, async () => {}, accept);
    assert.equal(result.status, 200);
  }
  const blocked = await submitContact({ payload: payload(), ip, now }, ready, async () => {
    throw new Error("mailer should not run");
  }, accept);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.body.error, "Please wait a few minutes before sending another message.");
});

test("a mailer failure stays a plain error", async () => {
  resetContactAttempts();
  const result = await submitContact({ payload: payload(), ip: "203.0.113.14", now }, ready, async () => {
    throw new Error("Email address not verified: inbox@example.com");
  }, accept);
  assert.equal(result.status, 503);
  assert.equal(JSON.stringify(result.body).includes("inbox@example.com"), false);
  assert.equal(JSON.stringify(result.body).includes("verified"), false);
});

});
