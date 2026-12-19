import { useCallback, useEffect, useState } from "react";
import { session } from "../app/services";
import { canPick, chooseSpell, lockedSlot, type SpellPair } from "../spells/spells";
import { useSessionSelector } from "./useSessionSelector";

const ERRORS: Record<string, string> = {
  notInChampSelect: "Champ select is over.",
  notConnected: "Not connected to your PC.",
};

// My two summoner spells as the client reports them. A tap shows at once and is sent to the client; it overrides the
// reported pair only until the client echoes it back, and is undone if the client refuses.
export function useSummonerSpells() {
  const spell1 = useSessionSelector((s) => (s.state.champSelect?.supported ? (s.state.champSelect.myTeam.find((p) => p.isLocal)?.spell1Id ?? 0) : 0));
  const spell2 = useSessionSelector((s) => (s.state.champSelect?.supported ? (s.state.champSelect.myTeam.find((p) => p.isLocal)?.spell2Id ?? 0) : 0));
  const position = useSessionSelector((s) => (s.state.champSelect?.supported ? (s.state.champSelect.myTeam.find((p) => p.isLocal)?.position ?? "") : ""));
  const [pending, setPending] = useState<SpellPair | null>(null);
  const [error, setError] = useState<string | null>(null);

  const slots: SpellPair = pending ?? [spell1, spell2];
  const locked = lockedSlot(slots, position);

  useEffect(() => {
    setPending((prev) => (prev && prev[0] === spell1 && prev[1] === spell2 ? null : prev));
  }, [spell1, spell2]);

  const choose = useCallback(
    (slot: 0 | 1, spellId: number) => {
      if (!canPick(spellId, position)) return;
      if (lockedSlot(pending ?? [spell1, spell2], position) === slot) return;
      const next = chooseSpell(pending ?? [spell1, spell2], slot, spellId);
      setPending(next);
      setError(null);
      void session.command({ name: "setSpells", spell1Id: next[0], spell2Id: next[1] }).then((result) => {
        if (result.ok) return;
        setPending(null);
        setError(ERRORS[result.error] ?? "Couldn't change your spells. Try again.");
      });
    },
    [pending, spell1, spell2, position],
  );

  return { slots, locked, position, choose, error };
}
