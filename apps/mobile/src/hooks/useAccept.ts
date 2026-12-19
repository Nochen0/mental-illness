import { useState } from "react";
import { session } from "../app/services";

const MESSAGES: Record<string, string> = {
  notReadyCheck: "The ready check is over.",
  notConnected: "Not connected to your PC.",
  lcuUnavailable: "The League client isn't reachable.",
};

export function useAccept() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const accept = async () => {
    setPending(true);
    setError(null);
    const result = await session.command({ name: "accept" });
    setPending(false);
    if (!result.ok) setError(MESSAGES[result.error] ?? "Couldn't accept. Try again.");
  };
  const decline = async () => {
    setPending(true);
    setError(null);
    const result = await session.command({ name: "decline" });
    setPending(false);
    if (!result.ok) setError(MESSAGES[result.error] ?? "Couldn't decline. Try again.");
  };
  return { accept, decline, pending, error };
}
