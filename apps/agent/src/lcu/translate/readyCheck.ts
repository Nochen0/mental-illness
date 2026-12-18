import { z } from "zod";
import type { ReadyCheck } from "@mental-illness/protocol";

const RawReadyCheck = z.object({
  state: z.string(),
  playerResponse: z.string().default("None"),
  timer: z.number().default(0),
});

const STATES: Record<string, ReadyCheck["state"]> = {
  InProgress: "inProgress",
  EveryoneReady: "everyoneReady",
};

const RESPONSES: Record<string, ReadyCheck["playerResponse"]> = {
  None: "none",
  Accepted: "accepted",
  Declined: "declined",
};

// the "not attached to a queue" error body has no `state`, so it parses to null
export function translateReadyCheck(raw: unknown): ReadyCheck | null {
  const parsed = RawReadyCheck.safeParse(raw);
  if (!parsed.success) return null;
  const state = STATES[parsed.data.state] ?? "unknown";
  const playerResponse = RESPONSES[parsed.data.playerResponse] ?? "unknown";
  return {
    state,
    playerResponse,
    secondsElapsed: parsed.data.timer,
    canAccept: state === "inProgress" && playerResponse === "none",
  };
}
