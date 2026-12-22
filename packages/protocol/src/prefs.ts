import { z } from "zod";

// Length of a ready check on the client's own timer.
export const READY_CHECK_SECONDS = 12;
// A delayed accept never waits past READY_CHECK_SECONDS minus this: the client's timer lags Riot's.
export const AUTO_ACCEPT_SAFETY_SECONDS = 4;
export const AUTO_ACCEPT_MAX_DELAY = READY_CHECK_SECONDS - AUTO_ACCEPT_SAFETY_SECONDS;

export const AutoAcceptMode = z.enum(["off", "instant", "delayed"]);
export type AutoAcceptMode = z.infer<typeof AutoAcceptMode>;

export const AutoAcceptPrefs = z.object({
  mode: AutoAcceptMode.default("off"),
  delaySeconds: z.number().int().min(1).max(AUTO_ACCEPT_MAX_DELAY).default(3),
  // set once the user has read the warning; "delayed" is refused without it
  delayedAcknowledged: z.boolean().default(false),
});
export type AutoAcceptPrefs = z.infer<typeof AutoAcceptPrefs>;

// Settings that belong to the PC and are applied by the agent. Every field has a default, so an older file or phone still parses.
export const PcPrefs = z.object({
  autoAccept: AutoAcceptPrefs.default(AutoAcceptPrefs.parse({})),
});
export type PcPrefs = z.infer<typeof PcPrefs>;

// rev goes up by one on every accepted write; a write must name the rev it was based on
export const PcPrefsState = z.object({
  rev: z.number().int().nonnegative(),
  values: PcPrefs,
});
export type PcPrefsState = z.infer<typeof PcPrefsState>;

export const defaultPcPrefs = (): PcPrefs => PcPrefs.parse({});
export const initialPcPrefsState = (): PcPrefsState => ({ rev: 0, values: defaultPcPrefs() });

// Client-timer second at which a delayed accept fires.
export const autoAcceptTarget = (prefs: AutoAcceptPrefs): number | null => {
  if (prefs.mode === "instant") return 0;
  if (prefs.mode === "delayed" && prefs.delayedAcknowledged) return Math.min(prefs.delaySeconds, AUTO_ACCEPT_MAX_DELAY);
  return null;
};
