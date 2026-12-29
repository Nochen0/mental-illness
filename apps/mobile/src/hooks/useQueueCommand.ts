import { useState } from "react";
import { session } from "../app/services";

const MESSAGES: Record<string, string> = {
  notInLobby: "You're not in a lobby any more.",
  notInQueue: "You're not in the queue any more.",
  cannotStartQueue: "The League client can't start this queue right now.",
  unsupportedMode: "Start this game in the League client.",
  notConnected: "Not connected to your PC.",
  lcuUnavailable: "The League client isn't reachable.",
};

export function useQueueCommand(name: "startQueue" | "cancelQueue" | "leaveLobby") {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async () => {
    setPending(true);
    setError(null);
    const result = await session.command({ name });
    setPending(false);
    if (!result.ok) setError(MESSAGES[result.error] ?? "That didn't work. Try again.");
  };
  return { run, pending, error };
}
