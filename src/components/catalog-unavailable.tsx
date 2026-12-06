"use client";

import { RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { startTransition } from "react";

export function CatalogUnavailable({ reset }: { reset: () => void }) {
  const router = useRouter();

  return (
    <div className="container interior-page missing-page">
      <header className="page-intro">
        <p className="eyebrow micro">Catalog connection</p>
        <h1>Catalog unavailable<span className="accent">.</span></h1>
        <p>The exercise catalog could not be loaded. Try again shortly. Your workout in the builder has not been changed.</p>
      </header>
      <button type="button" className="button button-primary" onClick={() => startTransition(() => {
        router.refresh();
        reset();
      })}>
        <RotateCcw size={17} aria-hidden="true" /> Try again
      </button>
    </div>
  );
}
