import type { FormEvent } from "react";

export function rememberSignOutPage(event: FormEvent<HTMLFormElement>) {
  const input = event.currentTarget.elements.namedItem("next");
  if (input instanceof HTMLInputElement) input.value = `${window.location.pathname}${window.location.search}`;
}
