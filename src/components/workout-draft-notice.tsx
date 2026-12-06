import type { DraftStorageState } from "@/workout/draft";

export function DraftNotice({ storage }: { storage: DraftStorageState }) {
  const message = {
    loading: "Loading your workout…",
    saved: "This workout stays on this device until you save it to your account. An active timer does not survive a reload.",
    temporary: "This device couldn’t keep your workout. You can still build and run it, but reloading or closing the tab can lose your changes.",
    invalid: "The previous workout could not be restored. New changes can still be kept on this device.",
  }[storage];
  return <p className="draft-notice" data-storage={storage} role="status">{message}</p>;
}
