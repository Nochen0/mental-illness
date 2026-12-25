import { create } from "zustand";

type TurnSelection = {
  // the action a tap would hover, what the client reports on it, and what counts when neither says anything
  actionId: number | undefined;
  reported: number | null;
  fallback: number | null;
  // what I tapped, per action, shown at once without waiting for the client
  taps: Record<number, number>;
};

export const emptyTurn: TurnSelection = { actionId: undefined, reported: null, fallback: null, taps: {} };

// Outside React state, so a tap rerenders only what shows the selection and not the whole grid.
export const useTurnStore = create<TurnSelection>(() => emptyTurn);

export const selectedOf = (s: TurnSelection): number | null => (s.actionId === undefined ? null : (s.taps[s.actionId] ?? s.reported ?? s.fallback));

export const tap = (actionId: number, championId: number) => useTurnStore.setState((s) => ({ taps: { ...s.taps, [actionId]: championId } }));

// Only if that champion is still the latest tap, so an older answer never undoes a newer one.
export const dropTap = (actionId: number, championId: number) =>
  useTurnStore.setState((s) => {
    if (s.taps[actionId] !== championId) return s;
    const { [actionId]: _dropped, ...taps } = s.taps;
    return { taps };
  });
