import { z } from "zod";
import type {
  ActionStatus,
  Ban,
  ChampSelect,
  ChampSelectPhase,
  MyAction,
  Player,
  Swap,
  SwapState,
} from "@mental-illness/protocol";
import { isDraftQueue } from "../../draftQueues";

const RawAction = z.object({
  id: z.number().int(),
  actorCellId: z.number().int(),
  type: z.string(),
  championId: z.number().int(),
  isInProgress: z.boolean(),
  completed: z.boolean(),
  isAllyAction: z.boolean(),
});

const RawPlayer = z.object({
  cellId: z.number().int(),
  championId: z.number().int().default(0),
  championPickIntent: z.number().int().default(0),
  assignedPosition: z.string().default(""),
  spell1Id: z.number().int().default(0),
  spell2Id: z.number().int().default(0),
  selectedSkinId: z.number().int().default(0),
  gameName: z.string().default(""),
  tagLine: z.string().default(""),
  nameVisibilityType: z.string().default(""),
});

const RawSwap = z.object({
  id: z.number().int().nonnegative(),
  cellId: z.number().int(),
  state: z.string().default(""),
});

const RawSession = z.object({
  localPlayerCellId: z.number().int(),
  queueId: z.number().int().default(0),
  disallowBanningTeammateHoveredChampions: z.boolean().default(false),
  actions: z.array(z.array(z.unknown())).default([]),
  trades: z.array(z.unknown()).default([]),
  pickOrderSwaps: z.array(z.unknown()).default([]),
  positionSwaps: z.array(z.unknown()).default([]),
  myTeam: z.array(z.unknown()).default([]),
  theirTeam: z.array(z.unknown()).default([]),
  timer: z
    .object({
      phase: z.string().default(""),
      adjustedTimeLeftInPhase: z.number().default(0),
      totalTimeInPhase: z.number().default(0),
    })
    .default({ phase: "", adjustedTimeLeftInPhase: 0, totalTimeInPhase: 0 }),
});

export type Action = {
  id: number;
  cellId: number;
  type: "ban" | "pick";
  championId: number;
  inProgress: boolean;
  completed: boolean;
  isAlly: boolean;
};

type RawPlayerT = z.infer<typeof RawPlayer>;

export type Session = {
  localCellId: number;
  queueId: number;
  bansBlockTeammateHovers: boolean;
  actions: Action[];
  pickTurns: number[][];
  trades: Swap[];
  pickOrderSwaps: Swap[];
  positionSwaps: Swap[];
  myTeam: RawPlayerT[];
  theirTeam: RawPlayerT[];
  timer: { phase: string; msLeft: number; totalMs: number };
};

// only AVAILABLE and INVALID were ever recorded; the rest are the client's usual names, assumed. Anything unknown is
// invalid so the phone never acts on a state it does not understand
const SWAP_STATES: Record<string, SwapState> = { AVAILABLE: "available", SENT: "sent", RECEIVED: "received", BUSY: "busy" };

const swaps = (list: unknown[]): Swap[] =>
  list.flatMap((item) => {
    const r = RawSwap.safeParse(item);
    return r.success ? [{ id: r.data.id, cellId: r.data.cellId, state: SWAP_STATES[r.data.state] ?? "invalid" }] : [];
  });

// bad entries are skipped one by one; types other than ban/pick (e.g. ten_bans_reveal) are dropped
export function parseSession(raw: unknown): Session | null {
  const parsed = RawSession.safeParse(raw);
  if (!parsed.success) return null;
  const s = parsed.data;
  const actions: Action[] = [];
  const pickTurns: number[][] = [];
  for (const group of s.actions) {
    const picking: number[] = [];
    for (const item of group) {
      const a = RawAction.safeParse(item);
      if (!a.success) continue;
      const type = a.data.type;
      if (type !== "ban" && type !== "pick") continue;
      if (type === "pick") picking.push(a.data.actorCellId);
      actions.push({
        id: a.data.id,
        cellId: a.data.actorCellId,
        type,
        championId: a.data.championId,
        inProgress: a.data.isInProgress,
        completed: a.data.completed,
        isAlly: a.data.isAllyAction,
      });
    }
    // the client groups actions by turn, so each group of picks is one turn
    if (picking.length > 0) pickTurns.push(picking);
  }
  const players = (list: unknown[]) =>
    list.flatMap((p) => {
      const r = RawPlayer.safeParse(p);
      return r.success ? [r.data] : [];
    });
  return {
    localCellId: s.localPlayerCellId,
    queueId: s.queueId,
    bansBlockTeammateHovers: s.disallowBanningTeammateHoveredChampions,
    actions,
    pickTurns,
    trades: swaps(s.trades),
    pickOrderSwaps: swaps(s.pickOrderSwaps),
    positionSwaps: swaps(s.positionSwaps),
    myTeam: players(s.myTeam),
    theirTeam: players(s.theirTeam),
    timer: { phase: s.timer.phase, msLeft: s.timer.adjustedTimeLeftInPhase, totalMs: s.timer.totalTimeInPhase },
  };
}

const status = (a: Action): ActionStatus => (a.completed ? "completed" : a.inProgress ? "inProgress" : "pending");

export const myActions = (s: Session): MyAction[] =>
  s.actions
    .filter((a) => a.cellId === s.localCellId)
    .map((a) => ({ actionId: a.id, type: a.type, championId: a.championId, status: status(a) }));

export const activeCellIds = (s: Session): number[] => [
  ...new Set(s.actions.filter((a) => a.inProgress && !a.completed).map((a) => a.cellId)),
];

// enemy bans stay championId 0 until the reveal, so they are excluded until then; a skipped ban is -1 and is kept
// sorted by cell: players lock bans in any order, and the diff treats bans as a set
export const revealedBans = (s: Session): Ban[] =>
  s.actions
    .filter((a) => a.type === "ban" && a.completed && a.championId !== 0)
    .map((a) => ({ cellId: a.cellId, championId: a.championId, isAlly: a.isAlly }))
    .sort((a, b) => a.cellId - b.cellId);

// pickable-champion-ids in the client does not exclude bans or picks, so we derive this ourselves
export const unavailableChampionIds = (s: Session): number[] => [
  ...new Set(s.actions.filter((a) => a.completed && a.championId > 0).map((a) => a.championId)),
];

const PHASES: Record<string, ChampSelectPhase> = {
  PLANNING: "planning",
  BAN_PICK: "banPick",
  FINALIZATION: "finalization",
  GAME_STARTING: "gameStarting",
};

// assumption: only HIDDEN hides a name; in ranked solo every player but the local one was HIDDEN
const playerName = (p: RawPlayerT): string | null => {
  if (p.nameVisibilityType === "HIDDEN" || p.gameName === "") return null;
  return p.tagLine === "" ? p.gameName : `${p.gameName}#${p.tagLine}`;
};

// During the pick phase the client reports a hover on the player's in-progress pick action, not in championPickIntent.
const actionHover = (s: Session, cellId: number): number =>
  s.actions.find((a) => a.type === "pick" && a.cellId === cellId && a.inProgress && !a.completed && a.championId > 0)?.championId ?? 0;

// my own ban hover is already in myActions, so only teammates carry one
const banHover = (s: Session, cellId: number): number =>
  s.actions.find((a) => a.type === "ban" && a.cellId === cellId && a.inProgress && !a.completed && a.championId > 0)?.championId ?? 0;

const toPlayer = (s: Session, p: RawPlayerT, showName: boolean): Player => ({
  cellId: p.cellId,
  name: showName ? playerName(p) : null,
  championId: p.championId,
  pickIntent: p.championPickIntent > 0 ? p.championPickIntent : actionHover(s, p.cellId),
  banHover: p.cellId === s.localCellId ? 0 : banHover(s, p.cellId),
  pickLocked: s.actions.some((a) => a.type === "pick" && a.cellId === p.cellId && a.completed),
  position: p.assignedPosition,
  spell1Id: p.spell1Id,
  spell2Id: p.spell2Id,
  skinId: p.selectedSkinId,
  isLocal: p.cellId === s.localCellId,
});

export function toChampSelect(s: Session): ChampSelect {
  if (!isDraftQueue(s.queueId)) return { supported: false, queueId: s.queueId };
  return {
    supported: true,
    localCellId: s.localCellId,
    phase: PHASES[s.timer.phase] ?? "unknown",
    msLeft: Math.max(0, s.timer.msLeft),
    totalMs: s.timer.totalMs,
    myTeam: s.myTeam.map((p) => toPlayer(s, p, true)),
    theirTeam: s.theirTeam.map((p) => toPlayer(s, p, false)),
    myActions: myActions(s),
    activeCellIds: activeCellIds(s),
    bans: revealedBans(s),
    unavailableChampionIds: unavailableChampionIds(s),
    bansBlockTeammateHovers: s.bansBlockTeammateHovers,
    trades: s.trades,
    pickOrderSwaps: s.pickOrderSwaps,
    positionSwaps: s.positionSwaps,
    pickTurns: s.pickTurns,
  };
}

export function translateSession(raw: unknown): { champSelect: ChampSelect; queueId: number } | null {
  const session = parseSession(raw);
  return session ? { champSelect: toChampSelect(session), queueId: session.queueId } : null;
}

export const translateChampSelect = (raw: unknown): ChampSelect | null => translateSession(raw)?.champSelect ?? null;
