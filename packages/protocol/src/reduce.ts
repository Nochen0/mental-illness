import type { StateEvent } from "./events";
import type { AgentState, Player, SupportedChampSelect } from "./state";

export const initialState: AgentState = {
  lcu: "disconnected",
  phase: "None",
  game: null,
  queueId: null,
  readyCheck: null,
  champSelect: null,
  lobby: null,
  invites: [],
  queueSeconds: null,
  autoAcceptAt: null,
};

function onChampSelect(state: AgentState, update: (cs: SupportedChampSelect) => SupportedChampSelect): AgentState {
  const cs = state.champSelect;
  if (!cs || !cs.supported) return state;
  return { ...state, champSelect: update(cs) };
}

const replacePlayer = (players: Player[], next: Player): Player[] =>
  players.some((p) => p.cellId === next.cellId) ? players.map((p) => (p.cellId === next.cellId ? next : p)) : players;

export function applyEvent(state: AgentState, event: StateEvent): AgentState {
  switch (event.name) {
    case "lcu":
      return { ...state, lcu: event.lcu };
    case "phase":
      return { ...state, phase: event.phase };
    case "game":
      return { ...state, game: event.game };
    case "queue":
      return { ...state, queueId: event.queueId };
    case "readyCheck":
      return { ...state, readyCheck: event.readyCheck };
    case "lobby":
      return { ...state, lobby: event.lobby };
    case "invites":
      return { ...state, invites: event.invites };
    case "champSelect":
      return { ...state, champSelect: event.champSelect };
    case "timer":
      return onChampSelect(state, (cs) => ({ ...cs, phase: event.phase, msLeft: event.msLeft, totalMs: event.totalMs }));
    case "player":
      return onChampSelect(state, (cs) =>
        event.side === "my"
          ? { ...cs, myTeam: replacePlayer(cs.myTeam, event.player) }
          : { ...cs, theirTeam: replacePlayer(cs.theirTeam, event.player) },
      );
    case "myActions":
      return onChampSelect(state, (cs) => ({ ...cs, myActions: event.myActions }));
    case "activeCells":
      return onChampSelect(state, (cs) => ({ ...cs, activeCellIds: event.activeCellIds }));
    case "bansAdded":
      return onChampSelect(state, (cs) => ({ ...cs, bans: [...cs.bans, ...event.bans].sort((a, b) => a.cellId - b.cellId) }));
    case "pickTurns":
      return onChampSelect(state, (cs) => ({ ...cs, pickTurns: event.pickTurns }));
    case "swaps":
      return onChampSelect(state, (cs) => ({ ...cs, trades: event.trades, pickOrderSwaps: event.pickOrderSwaps, positionSwaps: event.positionSwaps }));
    case "unavailable":
      return onChampSelect(state, (cs) => ({ ...cs, unavailableChampionIds: event.championIds }));
    case "prefs":
      return { ...state, prefs: event.prefs };
    case "autoAccept":
      return { ...state, autoAcceptAt: event.at };
  }
}
