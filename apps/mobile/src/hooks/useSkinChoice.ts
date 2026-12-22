import { useCallback, useEffect, useState } from "react";
import { session } from "../app/services";
import { useSessionSelector } from "./useSessionSelector";

const ERRORS: Record<string, string> = {
  notInChampSelect: "Champ select is over.",
  notConnected: "Not connected to your PC.",
};

// My skin as the client reports it. A choice shows at once and overrides the reported one until the client
// echoes it back, and is undone if the client refuses.
export function useSkinChoice() {
  const reported = useSessionSelector((s) => (s.state.champSelect?.supported ? (s.state.champSelect.myTeam.find((p) => p.isLocal)?.skinId ?? 0) : 0));
  const [pending, setPending] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPending((prev) => (prev === reported ? null : prev));
  }, [reported]);

  const choose = useCallback((skinId: number) => {
    setPending(skinId);
    setError(null);
    void session.command({ name: "setSkin", skinId }).then((result) => {
      if (result.ok) return;
      setPending(null);
      setError(ERRORS[result.error] ?? "Couldn't change your skin. Try again.");
    });
  }, []);

  return { skinId: pending ?? reported, choose, error };
}
