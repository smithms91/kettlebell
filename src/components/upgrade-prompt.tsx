"use client";

import Link from "next/link";
import { useEffect, useId, useRef } from "react";

export function UpgradePrompt({
  open,
  limit,
  onClose,
}: {
  open: boolean;
  limit: number;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  const closing = useRef(false);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
      return;
    }
    if (!dialog.open) return;
    closing.current = true;
    dialog.close();
    closing.current = false;
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    return () => {
      if (!dialog?.open) return;
      closing.current = true;
      dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className="upgrade-dialog"
      aria-labelledby={titleId}
      onClose={() => {
        if (!closing.current) onCloseRef.current();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onCloseRef.current();
      }}
    >
      <p className="micro account-panel-tag">Free plan</p>
      <h2 id={titleId}>You’ve reached {limit} saved workouts</h2>
      <p>
        Free accounts keep {limit} saved workouts. Delete one to save another, or see what Premium includes.
        Unlimited saves are the Premium plan. Checkout isn’t open, so this does not start a payment.
      </p>
      <div className="upgrade-dialog-actions">
        <Link href="/premium" className="button button-primary">See Premium</Link>
        <button type="button" className="workout-control" onClick={() => onCloseRef.current()}>Close</button>
      </div>
    </dialog>
  );
}
