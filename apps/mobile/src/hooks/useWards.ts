import type { Ward } from "@mental-illness/protocol";
import { useCallback, useEffect, useState } from "react";
import { session } from "../app/services";

const ERRORS: Record<string, string> = {
  notInChampSelect: "Champ select is over.",
  notConnected: "Not connected to your PC.",
};

// My wards, asked for once. The equipped one is not part of champ select state, so a choice is remembered here:
// it shows at once and is undone if the client refuses. Null wards until they arrive, or when the PC cannot list them.
export function useWards() {
  const [wards, setWards] = useState<Ward[] | null>(null);
  const [confirmed, setConfirmed] = useState<number | null>(null);
  const [pending, setPending] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void session.command({ name: "listWards" }).then((result) => {
      if (!alive || !result.ok || result.data?.kind !== "wards") return;
      setWards(result.data.wards);
      setConfirmed(result.data.selectedId);
    });
    return () => {
      alive = false;
    };
  }, []);

  const choose = useCallback((wardId: number) => {
    setPending(wardId);
    setError(null);
    void session.command({ name: "setWard", wardId }).then((result) => {
      if (result.ok) setConfirmed(wardId);
      else setError(ERRORS[result.error] ?? "Couldn't change your ward. Try again.");
      setPending((prev) => (prev === wardId ? null : prev));
    });
  }, []);

  return { wards, selectedId: pending ?? confirmed, choose, error };
}
