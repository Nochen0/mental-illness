import { useState } from "react";
import { session } from "../app/services";

const MESSAGES: Record<string, string> = {
  cannotCreateLobby: "You can't change the lobby right now.",
  unsupportedMode: "That mode can't be created from the phone.",
  notConnected: "Not connected to your PC.",
  lcuUnavailable: "The League client isn't reachable.",
};

export function useCreateLobby() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const create = async (queueId: number): Promise<boolean> => {
    setPending(true);
    setError(null);
    const result = await session.command({ name: "createLobby", queueId });
    setPending(false);
    if (!result.ok) setError(MESSAGES[result.error] ?? "Couldn't create the lobby. Try again.");
    return result.ok;
  };
  return { create, pending, error };
}
