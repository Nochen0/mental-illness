import { useCallback, useEffect, useState } from "react";
import { session } from "../app/services";
import { NO_BAN_ID, type Focus } from "../champSelect/derive";

const ERRORS: Record<string, string> = {
  championUnavailable: "That champion isn't available.",
  notYourTurn: "It isn't your turn.",
  actionNotFound: "That action is already done.",
  typeMismatch: "That action is already done.",
  notConnected: "Not connected to your PC.",
};

type Command = Parameters<typeof session.command>[0];

const send = async (command: Command, onError: (message: string) => void): Promise<boolean> => {
  console.log("[turn] sending", JSON.stringify(command));
  const result = await session.command(command);
  console.log("[turn] result", JSON.stringify(result));
  if (!result.ok) onError(ERRORS[result.error] ?? "Couldn't send that. Try again.");
  return result.ok;
};

// My selection for the current turn, and the commands that hover it and lock it in. In the intent phase tapping only hovers.
// The ban hover and the pick intent are separate actions, so each keeps its own champion: the value comes from the action
// as the client reports it, and a tap only overrides it until the client echoes it back.
export function useTurnActions(focus: Focus) {
  const [pending, setPending] = useState<Record<number, number>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const turn = focus.kind === "myBan" || focus.kind === "myPick" || focus.kind === "intent" ? focus : null;
  const actionId = turn?.action.actionId;
  const reported = turn && turn.action.championId > 0 ? turn.action.championId : null;
  // On my ban turn "No ban" is the default choice until I tap a champion (or the client reports a hover).
  const selectedId = actionId === undefined ? null : (pending[actionId] ?? reported ?? (focus.kind === "myBan" ? NO_BAN_ID : null));

  useEffect(() => setError(null), [focus.kind]);

  // Once the client reports what I tapped, its value is the truth again (so a change made on the PC shows up too).
  useEffect(() => {
    if (actionId === undefined) return;
    setPending((prev) => (prev[actionId] !== undefined && prev[actionId] === reported ? withoutKey(prev, actionId) : prev));
  }, [actionId, reported]);

  // Stable while the turn stays the same, so memoized grid tiles don't rerender on every tap.
  const select = useCallback(
    (id: number) => {
      if (actionId === undefined) return;
      setPending((prev) => ({ ...prev, [actionId]: id }));
      setError(null);
      // skipping a ban is only chosen here; there is nothing to hover in the client
      if (id === NO_BAN_ID) return;
      void send({ name: "hover", actionId, championId: id }, setError).then((ok) => {
        if (!ok) setPending((prev) => withoutKey(prev, actionId));
      });
    },
    [actionId],
  );

  // True when the client took the ban or pick.
  const confirm = async (): Promise<boolean> => {
    if (!turn || turn.kind === "intent" || selectedId === null) return false;
    setBusy(true);
    setError(null);
    const ok = await send({ name: turn.kind === "myBan" ? "ban" : "pick", actionId: turn.action.actionId, championId: selectedId }, setError);
    setBusy(false);
    return ok;
  };

  return { selectedId, busy, error, select, confirm };
}

function withoutKey(record: Record<number, number>, key: number): Record<number, number> {
  const { [key]: _removed, ...rest } = record;
  return rest;
}
