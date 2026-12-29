import type { AgentState, Ban, StateEvent, SupportedChampSelect } from "@mental-illness/protocol";

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => deepEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

const sameCells = (a: { cellId: number }[], b: { cellId: number }[]) =>
  a.length === b.length && a.every((p, i) => p.cellId === b[i]?.cellId);

const hasBan = (list: Ban[], ban: Ban) => list.some((x) => deepEqual(x, ban));

// bans only get added in a draft; a removed or changed ban (or a roster change) is a full replacement
function sameShape(a: SupportedChampSelect, b: SupportedChampSelect): boolean {
  return (
    a.localCellId === b.localCellId &&
    a.bansBlockTeammateHovers === b.bansBlockTeammateHovers &&
    sameCells(a.myTeam, b.myTeam) &&
    sameCells(a.theirTeam, b.theirTeam) &&
    a.bans.every((ban) => hasBan(b.bans, ban))
  );
}

// who acts, or the order they act in, differs
const turnMoved = (a: SupportedChampSelect, b: SupportedChampSelect): boolean =>
  !deepEqual(a.activeCellIds, b.activeCellIds) ||
  !deepEqual(a.pickTurns, b.pickTurns) ||
  !deepEqual(a.myActions.map((x) => x.status), b.myActions.map((x) => x.status));

function diffChampSelect(a: AgentState["champSelect"], b: AgentState["champSelect"]): StateEvent[] {
  if (deepEqual(a, b)) return [];
  if (!a || !b || !a.supported || !b.supported || !sameShape(a, b)) return [{ name: "champSelect", champSelect: b }];
  // phones render after every event, so a turn change split into parts would briefly show the wrong player picking
  if (turnMoved(a, b)) return [{ name: "champSelect", champSelect: b }];

  const out: StateEvent[] = [];
  if (a.phase !== b.phase || a.msLeft !== b.msLeft || a.totalMs !== b.totalMs) {
    out.push({ name: "timer", phase: b.phase, msLeft: b.msLeft, totalMs: b.totalMs });
  }
  b.myTeam.forEach((p, i) => {
    if (!deepEqual(a.myTeam[i], p)) out.push({ name: "player", side: "my", player: p });
  });
  b.theirTeam.forEach((p, i) => {
    if (!deepEqual(a.theirTeam[i], p)) out.push({ name: "player", side: "their", player: p });
  });
  if (!deepEqual(a.myActions, b.myActions)) out.push({ name: "myActions", myActions: b.myActions });
  if (!deepEqual(a.trades, b.trades) || !deepEqual(a.pickOrderSwaps, b.pickOrderSwaps) || !deepEqual(a.positionSwaps, b.positionSwaps)) {
    out.push({ name: "swaps", trades: b.trades, pickOrderSwaps: b.pickOrderSwaps, positionSwaps: b.positionSwaps });
  }
  const added = b.bans.filter((ban) => !hasBan(a.bans, ban));
  if (added.length > 0) out.push({ name: "bansAdded", bans: added });
  if (!deepEqual(a.unavailableChampionIds, b.unavailableChampionIds)) {
    out.push({ name: "unavailable", championIds: b.unavailableChampionIds });
  }
  return out;
}

export function diffState(prev: AgentState, next: AgentState): StateEvent[] {
  const out: StateEvent[] = [];
  if (prev.lcu !== next.lcu) out.push({ name: "lcu", lcu: next.lcu });
  if (prev.phase !== next.phase) out.push({ name: "phase", phase: next.phase });
  if (prev.game !== next.game) out.push({ name: "game", game: next.game });
  if (prev.queueId !== next.queueId) out.push({ name: "queue", queueId: next.queueId });
  if (!deepEqual(prev.readyCheck, next.readyCheck)) out.push({ name: "readyCheck", readyCheck: next.readyCheck });
  if (!deepEqual(prev.lobby, next.lobby)) out.push({ name: "lobby", lobby: next.lobby });
  if (!deepEqual(prev.invites, next.invites)) out.push({ name: "invites", invites: next.invites });
  out.push(...diffChampSelect(prev.champSelect, next.champSelect));
  if (next.prefs && !deepEqual(prev.prefs, next.prefs)) out.push({ name: "prefs", prefs: next.prefs });
  if (prev.autoAcceptAt !== next.autoAcceptAt) out.push({ name: "autoAccept", at: next.autoAcceptAt });
  return out;
}
