// Hand-written LCU-shaped sessions. The layout mirrors what a ranked solo draft looked like in a recording
// (simultaneous bans, a ten_bans_reveal pseudo-action, then picks in turns); ids and champions are made up.

export type RawAction = {
  id: number;
  actorCellId: number;
  type: string;
  championId: number;
  isInProgress: boolean;
  completed: boolean;
  isAllyAction: boolean;
};

export type RawSession = ReturnType<typeof rankedDraft>;

const action = (id: number, cell: number, type: string, over: Partial<RawAction> = {}): RawAction => ({
  id,
  actorCellId: cell,
  type,
  championId: 0,
  isInProgress: false,
  completed: false,
  isAllyAction: cell >= 0 && cell < 5,
  ...over,
});

const POSITIONS = ["utility", "top", "bottom", "middle", "jungle"];

const player = (cell: number, local: number) => ({
  cellId: cell,
  championId: 0,
  championPickIntent: 0,
  assignedPosition: cell < 5 ? POSITIONS[cell] : "",
  spell1Id: 4,
  spell2Id: 14,
  gameName: cell === local ? "Me" : "",
  tagLine: cell === local ? "EUW" : "",
  nameVisibilityType: cell === local ? "UNHIDDEN" : "HIDDEN",
});

export function rankedDraft(opts: { local?: number; queueId?: number } = {}) {
  const local = opts.local ?? 2;
  const bans = Array.from({ length: 10 }, (_, i) => action(i, i, "ban", { isInProgress: true }));
  return {
    localPlayerCellId: local,
    queueId: opts.queueId ?? 420,
    disallowBanningTeammateHoveredChampions: true,
    actions: [
      bans,
      [action(102, -1, "ten_bans_reveal")],
      [action(10, 0, "pick")],
      [action(11, 5, "pick"), action(12, 6, "pick")],
      [action(13, 1, "pick"), action(14, 2, "pick")],
      [action(15, 7, "pick"), action(16, 8, "pick")],
      [action(17, 3, "pick"), action(18, 4, "pick")],
      [action(19, 9, "pick")],
    ],
    trades: [] as RawSwap[],
    pickOrderSwaps: [] as RawSwap[],
    positionSwaps: [] as RawSwap[],
    myTeam: [0, 1, 2, 3, 4].map((c) => player(c, local)),
    theirTeam: [5, 6, 7, 8, 9].map((c) => player(c, local)),
    timer: { phase: "BAN_PICK", adjustedTimeLeftInPhase: 25000, totalTimeInPhase: 30000 },
  };
}

export type RawSwap = { id: number; cellId: number; state: string };

export function withSwaps(session: RawSession, kind: "trades" | "pickOrderSwaps" | "positionSwaps", swaps: RawSwap[]): RawSession {
  return { ...session, [kind]: swaps };
}

export function patchAction(session: RawSession, id: number, patch: Partial<RawAction>): RawSession {
  const next = structuredClone(session);
  for (const group of next.actions) {
    for (const a of group) if (a.id === id) Object.assign(a, patch);
  }
  return next;
}

export function patchPlayer(session: RawSession, cell: number, patch: Record<string, unknown>): RawSession {
  const next = structuredClone(session);
  for (const p of [...next.myTeam, ...next.theirTeam]) if (p.cellId === cell) Object.assign(p, patch);
  return next;
}

export function withTimer(session: RawSession, phase: string, msLeft: number): RawSession {
  const next = structuredClone(session);
  next.timer = { phase, adjustedTimeLeftInPhase: msLeft, totalTimeInPhase: next.timer.totalTimeInPhase };
  return next;
}

export const blindPick = (): RawSession => {
  const s = rankedDraft({ queueId: 430 });
  s.actions = [[...s.myTeam.map((p) => action(p.cellId, p.cellId, "pick", { isInProgress: true }))]];
  return s;
};
