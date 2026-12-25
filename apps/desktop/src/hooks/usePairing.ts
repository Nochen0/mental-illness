import { getCurrentWindow } from "@tauri-apps/api/window";
import { useCallback, useEffect, useRef, useState } from "react";
import { agentCall, type AgentStatus, type Pairing } from "../agentApi";

export function usePairing({ open, expiresAt }: AgentStatus["pairing"]) {
  const [pairing, setPairing] = useState<Pairing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  const renew = useCallback(async (address?: string) => {
    if (busy.current) return;
    busy.current = true;
    try {
      if (address) await agentCall("PUT", "/address", { url: address });
      setPairing(await agentCall<Pairing>("POST", "/pairing"));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    void renew();
  }, [renew]);

  // a new code is opened only while someone can see it, never from the tray
  useEffect(() => {
    if (open || !pairing) return;
    const timer = setInterval(async () => {
      if (await getCurrentWindow().isVisible()) void renew();
      // longer than the status poll, so a status from before our own renew can't trigger another
    }, 2000);
    return () => clearInterval(timer);
  }, [open, pairing, renew]);

  // a later window than ours (`agent pair`) means the code on screen is dead; an earlier one is just an old poll
  const stale = open && pairing !== null && (expiresAt ?? 0) > pairing.expiresAt;

  return { pairing, stale, error, renew };
}
