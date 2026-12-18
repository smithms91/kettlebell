"use client";

import { parseContactFields } from "@/contact/fields";
import { useState, type FormEvent } from "react";

export function ContactForm() {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      name: String(data.get("name") ?? ""),
      email: String(data.get("email") ?? ""),
      message: String(data.get("message") ?? ""),
      fax: String(data.get("fax") ?? ""),
    };
    const parsed = parseContactFields(payload);
    if (!parsed.ok) {
      setSent(false);
      setError(parsed.error);
      return;
    }
    setSending(true);
    setError("");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body: unknown = await response.json().catch(() => undefined);
      const message = body && typeof body === "object" && "error" in body && typeof body.error === "string"
        ? body.error
        : "Couldn’t send that message. Please try again.";
      if (!response.ok) {
        setSent(false);
        setError(message);
        return;
      }
      form.reset();
      setSent(true);
    } catch {
      setSent(false);
      setError("Couldn’t send that message. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="contact-form" onSubmit={(event) => void onSubmit(event)} noValidate>
      <label>
        Name
        <input name="name" type="text" autoComplete="name" maxLength={80} required />
      </label>
      <label>
        Email
        <input name="email" type="email" autoComplete="email" inputMode="email" maxLength={254} required />
      </label>
      <label>
        Message
        <textarea name="message" rows={6} maxLength={2000} required />
      </label>
      <div className="contact-honey" aria-hidden="true">
        <label>
          Fax
          <input name="fax" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>
      <button type="submit" className="button button-primary" disabled={sending}>
        {sending ? "Sending" : "Send"}
      </button>
      {sent && <p role="status">Message sent. A reply will come by email.</p>}
      {error && <p className="contact-error" role="alert">{error}</p>}
    </form>
  );
}
