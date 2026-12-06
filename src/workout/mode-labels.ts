/** User-facing timer format names — keep builder and sample players in sync. */
export const modeLabels = {
  emom: "EMOM",
  forTime: "For time",
  workRest: "Work/rest",
} as const;

export type SessionModeLabel = (typeof modeLabels)[keyof typeof modeLabels];
