import { useState } from "react";
import { session } from "../app/services";

type Name = "acceptInvite" | "declineInvite";

const FALLBACK: Record<Name, string> = { acceptInvite: "Couldn't join", declineInvite: "Couldn't decline" };
const MESSAGES: Record<string, string> = {
  inviteUnavailable: "No longer available",
  notConnected: "PC not connected",
  lcuUnavailable: "Client unreachable",
};

export function useInviteCommand() {
  const [pending, setPending] = useState<Name | null>(null);
  const [failed, setFailed] = useState<{ inviteId: string; name: Name; message: string } | null>(null);
  const run = async (name: Name, inviteId: string) => {
    setPending(name);
    setFailed(null);
    const result = await session.command({ name, inviteId });
    setPending(null);
    if (!result.ok) setFailed({ inviteId, name, message: MESSAGES[result.error] ?? FALLBACK[name] });
  };
  return { run, pending, failed };
}
