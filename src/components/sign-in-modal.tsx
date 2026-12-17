"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { safeReturnPath } from "@/auth/config";
import { ProviderButtons } from "@/components/sign-in-panel";
import { pendingSessionStorageKey, withResumeSession } from "@/workout/history";

export const openSignInEvent = "kettlebell-open-sign-in";
export const signedInEvent = "kettlebell-signed-in";

export function requestSignIn() {
  window.dispatchEvent(new Event(openSignInEvent));
}

export function SignInModal({ open, failed, onClose }: { open: boolean; failed?: boolean; onClose: () => void }) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const next = currentReturnPath();

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    panel?.querySelector<HTMLElement>("button.google-sign-in, button")?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !panel) return;
      const items = [...panel.querySelectorAll<HTMLElement>("button, a, input")].filter((item) => !item.hasAttribute("disabled"));
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      previous?.focus();
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="sign-in-backdrop" onMouseDown={onClose}>
      <div
        ref={panelRef}
        className="sign-in-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button type="button" className="sign-in-dialog-close" aria-label="Close" onClick={onClose}>
          <X aria-hidden="true" size={18} />
        </button>
        <p className="sign-in-dialog-brand" id={titleId}>
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="m12 13-2-5c-.5-1.6.4-2.7 2-2.7h8c1.6 0 2.5 1.1 2 2.7l-2 5" />
              <path d="M16 12c-5.3 0-9 4.2-9 9.2C7 25 10.4 27 16 27s9-2 9-5.8c0-5-3.7-9.2-9-9.2Z" />
            </svg>
          </span>
          KettleClub
        </p>
        <p className="sign-in-dialog-copy">Signing in saves workouts to your account.</p>
        {failed && <p className="workout-error" role="alert">Sign-in didn’t finish. Please try again.</p>}
        <form className="sign-in-actions" action="/auth/start" method="post" onSubmit={(event) => {
          const input = event.currentTarget.querySelector('input[name="next"]');
          if (input instanceof HTMLInputElement) input.value = currentReturnPath();
        }}>
          <ProviderButtons providers={["google"]} next={next} />
        </form>
      </div>
    </div>,
    document.body,
  );
}

function currentReturnPath() {
  if (typeof window === "undefined") return "/";
  const params = new URLSearchParams(window.location.search);
  params.delete("signin");
  params.delete("auth");
  const search = params.toString();
  const path = safeReturnPath(`${window.location.pathname}${search ? `?${search}` : ""}`) ?? "/";
  let pending = false;
  try {
    pending = sessionStorage.getItem(pendingSessionStorageKey) !== null;
  } catch {
    pending = false;
  }
  return withResumeSession(path, pending);
}
