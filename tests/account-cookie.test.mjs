import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createChunks, stringToBase64URL } from "@supabase/ssr";
import { accountCookieName, headerAccountFromCookies } from "../src/auth/account-cookie.ts";

const photo = "https://lh3.googleusercontent.com/a/example";

function sessionCookie(user, extra = "") {
  const session = JSON.stringify({ access_token: extra, user });
  return createChunks(accountCookieName, `base64-${stringToBase64URL(session)}`);
}

test("header photo is read from the session cookie without an auth request", async () => {
  const cookies = sessionCookie({
    email: "ada@example.com",
    user_metadata: { full_name: "Ada Lovelace", avatar_url: photo },
  });
  assert.equal(cookies.some((cookie) => cookie.name === accountCookieName), true);
  assert.deepEqual(await headerAccountFromCookies(cookies), { label: "Ada Lovelace", avatarUrl: photo });
});

test("a chunked session cookie still yields the photo", async () => {
  const cookies = sessionCookie({
    email: "ada@example.com",
    user_metadata: { picture: photo },
  }, "x".repeat(8000));
  assert.equal(cookies.some((cookie) => cookie.name === `${accountCookieName}.0`), true);
  assert.equal(cookies.some((cookie) => cookie.name === accountCookieName), false);
  assert.deepEqual(await headerAccountFromCookies(cookies), { label: "ada@example.com", avatarUrl: photo });
  assert.equal(await headerAccountFromCookies(cookies.slice(0, -1)), undefined);
});

test("an insecure or anonymous session does not paint a photo", async () => {
  const insecure = sessionCookie({
    email: "ada@example.com",
    user_metadata: { avatar_url: "http://insecure.example/a.png", name: "Ada" },
  });
  assert.deepEqual(await headerAccountFromCookies(insecure), { label: "Ada" });
  const anonymous = sessionCookie({ email: "ada@example.com", is_anonymous: true, user_metadata: { avatar_url: photo } });
  assert.equal(await headerAccountFromCookies(anonymous), undefined);
  assert.equal(await headerAccountFromCookies([{ name: accountCookieName, value: "base64-not-json" }]), undefined);
  assert.equal(await headerAccountFromCookies([]), undefined);
});

test("the layout reads the cookie and the header does not load workouts for the photo", () => {
  const layout = readFileSync(new URL("../src/app/layout.tsx", import.meta.url), "utf8");
  const header = readFileSync(new URL("../src/components/site-account.tsx", import.meta.url), "utf8");
  assert.match(layout, /headerAccountFromCookies/);
  assert.doesNotMatch(layout, /getUser\s*\(/);
  assert.doesNotMatch(header, /\/api\/my-workouts/);
  assert.match(header, /photoUrl/);
});
