import { useEffect, useState } from "react";
import { probePc } from "../connection/probe";
import type { PcEntry } from "../connection/session";

const INTERVAL_MS = 5000;

// Online/offline for the PCs other than the active one (the session already knows about that one), checked now and
// every few seconds while `enabled`. A PC not yet checked is missing from the result.
export function usePcReachability(pcs: readonly PcEntry[], skipId: string | null, enabled: boolean): Record<string, boolean> {
  const [reachable, setReachable] = useState<Record<string, boolean>>({});
  const key = pcs.map((p) => `${p.id}@${p.url}`).join("|");

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const check = () => {
      for (const pc of pcs) {
        if (pc.id === skipId) continue;
        void probePc(pc.url).then((ok) => {
          if (alive) setReachable((prev) => (prev[pc.id] === ok ? prev : { ...prev, [pc.id]: ok }));
        });
      }
    };
    check();
    const timer = setInterval(check, INTERVAL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
    // `pcs` is covered by `key`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, skipId, key]);

  return reachable;
}
