import { useCallback, useEffect, useState } from "react";
import { session } from "../app/services";
import type { Focus } from "../champSelect/derive";

const ERRORS: Record<string, string> = {
  championUnavailable: "That champion isn't available.",
  notYourTurn: "It isn't your turn.",
  actionNotFound: "That action is already done.",
  typeMismatch: "That action is already done.",
  notConnected: "Not connected to your PC.",
};

const send = async (command: Parameters<typeof session.command>[0], onError: (message: string) => void) => {
  const result = await session.command(command);
  if (!result.ok) onError(ERRORS[result.error] ?? "Couldn't send that. Try again.");
};

// My selection for the current ban or pick, and the commands that hover and lock it in.
export function useTurnActions(focus: Focus) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A new kind of turn starts with nothing selected.
  useEffect(() => {
    setSelectedId(null);
    setError(null);
  }, [focus.kind]);

  const turn = focus.kind === "myBan" || focus.kind === "myPick" ? focus : null;

  // Stable while the turn stays the same, so memoized grid tiles don't rerender on every tap.
  const actionId = turn?.action.actionId;
  const select = useCallback(
    (id: number) => {
      if (actionId === undefined) return;
      setSelectedId(id);
      setError(null);
      void send({ name: "hover", actionId, championId: id }, setError);
    },
    [actionId],
  );

  const confirm = async () => {
    if (!turn || selectedId === null) return;
    setBusy(true);
    setError(null);
    await send({ name: turn.kind === "myBan" ? "ban" : "pick", actionId: turn.action.actionId, championId: selectedId }, setError);
    setBusy(false);
  };

  return { selectedId, busy, error, select, confirm };
}
