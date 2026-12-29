import { useState } from "react";
import type { Command } from "@mental-illness/protocol";
import { session } from "../app/services";

type LobbyCommand = Extract<Command, { name: "inviteFriend" | "kickMember" | "promoteMember" | "setMemberCanInvite" }>;

// short enough for an invite tile
const MESSAGES: Record<string, string> = {
  friendUnavailable: "Not online",
  cannotInvite: "Can't invite",
  notAllowed: "Not allowed",
  memberUnavailable: "Already left",
  notInLobby: "Not in a lobby",
  notConnected: "PC not connected",
  lcuUnavailable: "Client unreachable",
};

export function useLobbyCommand() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (command: LobbyCommand): Promise<boolean> => {
    setPending(true);
    setError(null);
    const result = await session.command(command);
    setPending(false);
    if (!result.ok) setError(MESSAGES[result.error] ?? "Didn't work");
    return result.ok;
  };
  return { run, pending, error };
}
