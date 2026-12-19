import { useState } from "react";
import type { LobbyRole } from "@mental-illness/protocol";
import { session } from "../app/services";

export function useSetPositions() {
  const [error, setError] = useState<string | null>(null);
  const set = async (first: string | null, second: string | null) => {
    setError(null);
    const result = await session.command({ name: "setPositions", first: first as LobbyRole | null, second: second as LobbyRole | null });
    if (!result.ok) setError(result.error === "notConnected" ? "Not connected to your PC." : "Couldn't change your roles.");
  };
  return { set, error };
}
