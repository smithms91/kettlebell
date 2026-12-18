"use client";

import { contactSubjects, parseContactFields } from "@/contact/fields";
import { useEffect, useRef, useState, type FormEvent } from "react";

const sendError = "Couldn’t send that message. Please try again.";

type TurnstileApi = {
  render: (element: HTMLElement, options: {
    sitekey: string;
    execution: "execute";
    appearance: "interaction-only";
    callback: (token: string) => void;
    "error-callback": () => void;
  }) => string;
  execute: (widgetId: string) => void;
  reset: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export function ContactForm({ siteKey, opened }: { siteKey: string; opened: string }) {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const widget = useRef("");
  const box = useRef<HTMLDivElement>(null);
  const pending = useRef<{ resolve: (token: string) => void; reject: () => void } | null>(null);

  useEffect(() => {
    if (!siteKey || !box.current) return;
    let cancelled = false;
    const mount = () => {
      if (cancelled || !box.current || !window.turnstile || widget.current) return;
      widget.current = window.turnstile.render(box.current, {
        sitekey: siteKey,
        execution: "execute",
        appearance: "interaction-only",
        callback: (token) => pending.current?.resolve(token),
        "error-callback": () => pending.current?.reject(),
      });
    };
    if (window.turnstile) {
      mount();
      return () => {
        cancelled = true;
      };
    }
    const existing = document.querySelector<HTMLScriptElement>("script[data-turnstile='contact']");
    const script = existing ?? document.createElement("script");
    if (!existing) {
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.dataset.turnstile = "contact";
      document.head.appendChild(script);
    }
    script.addEventListener("load", mount);
    return () => {
      cancelled = true;
      script.removeEventListener("load", mount);
    };
  }, [siteKey]);

  function challengeToken() {
    if (!siteKey || !window.turnstile || !widget.current) return Promise.resolve("");
    return new Promise<string>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(), 12_000);
      pending.current = {
        resolve: (token) => {
          window.clearTimeout(timer);
          resolve(token);
        },
        reject: () => {
          window.clearTimeout(timer);
          reject();
        },
      };
      window.turnstile?.execute(widget.current);
    });
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      subject: String(data.get("subject") ?? ""),
      name: String(data.get("name") ?? ""),
      email: String(data.get("email") ?? ""),
      message: String(data.get("message") ?? ""),
      fax: String(data.get("fax") ?? ""),
      opened: String(data.get("opened") ?? ""),
      turnstileToken: "",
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
      payload.turnstileToken = await challengeToken();
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body: unknown = await response.json().catch(() => undefined);
      const message = body && typeof body === "object" && "error" in body && typeof body.error === "string"
        ? body.error
        : sendError;
      if (!response.ok) {
        if (widget.current) window.turnstile?.reset(widget.current);
        setSent(false);
        setError(message);
        return;
      }
      form.reset();
      setSent(true);
    } catch {
      if (widget.current) window.turnstile?.reset(widget.current);
      setSent(false);
      setError(sendError);
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="contact-form" onSubmit={(event) => void onSubmit(event)} noValidate>
      <label>
        Subject
        <select name="subject" required defaultValue="">
          <option value="" disabled>Choose one</option>
          {contactSubjects.map((subject) => <option key={subject} value={subject}>{subject}</option>)}
        </select>
      </label>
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
      <input type="hidden" name="opened" defaultValue={opened} />
      <div ref={box} />
      <button type="submit" className="button button-primary" disabled={sending}>
        {sending ? "Sending" : "Send"}
      </button>
      <p className="contact-note">Spam checks use <a href="https://www.cloudflare.com/turnstile-privacy-policy/">Cloudflare Turnstile</a>.</p>
      {sent && <p role="status">Message sent. A reply will come by email.</p>}
      {error && <p className="contact-error" role="alert">{error}</p>}
    </form>
  );
}
