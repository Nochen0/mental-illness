import { z } from "zod";

export const PROTOCOL_VERSION = 1;

export const Phase = z.enum([
  "None",
  "Lobby",
  "Matchmaking",
  "CheckedIntoTournament",
  "ReadyCheck",
  "ChampSelect",
  "GameStart",
  "FailedToLaunch",
  "InProgress",
  "Reconnect",
  "WaitingForStats",
  "PreEndOfGame",
  "EndOfGame",
  "TerminatedInError",
]);
export type Phase = z.infer<typeof Phase>;

export const ReadyCheck = z.object({
  state: z.enum(["inProgress", "everyoneReady", "unknown"]),
  playerResponse: z.enum(["none", "accepted", "declined", "unknown"]),
  secondsElapsed: z.number(),
  canAccept: z.boolean(),
});
export type ReadyCheck = z.infer<typeof ReadyCheck>;

export const ChampSelectPhase = z.enum(["planning", "banPick", "finalization", "gameStarting", "unknown"]);
export type ChampSelectPhase = z.infer<typeof ChampSelectPhase>;

export const ActionType = z.enum(["ban", "pick"]);
export type ActionType = z.infer<typeof ActionType>;

export const ActionStatus = z.enum(["pending", "inProgress", "completed"]);
export type ActionStatus = z.infer<typeof ActionStatus>;

export const MyAction = z.object({
  actionId: z.number().int(),
  type: ActionType,
  championId: z.number().int(),
  status: ActionStatus,
});
export type MyAction = z.infer<typeof MyAction>;

export const Player = z.object({
  cellId: z.number().int(),
  name: z.string().nullable(),
  championId: z.number().int(),
  pickIntent: z.number().int(),
  position: z.string(),
  spell1Id: z.number().int(),
  spell2Id: z.number().int(),
  isLocal: z.boolean(),
});
export type Player = z.infer<typeof Player>;

export const Ban = z.object({
  cellId: z.number().int(),
  championId: z.number().int(),
  isAlly: z.boolean(),
});
export type Ban = z.infer<typeof Ban>;

export const SupportedChampSelect = z.object({
  supported: z.literal(true),
  localCellId: z.number().int(),
  phase: ChampSelectPhase,
  msLeft: z.number(),
  totalMs: z.number(),
  myTeam: z.array(Player),
  theirTeam: z.array(Player),
  myActions: z.array(MyAction),
  activeCellIds: z.array(z.number().int()),
  bans: z.array(Ban),
  unavailableChampionIds: z.array(z.number().int()),
  // from the session: when true a champion a teammate is hovering cannot be banned
  bansBlockTeammateHovers: z.boolean(),
});

export const UnsupportedChampSelect = z.object({
  supported: z.literal(false),
  queueId: z.number().int(),
});

export const ChampSelect = z.discriminatedUnion("supported", [SupportedChampSelect, UnsupportedChampSelect]);
export type ChampSelect = z.infer<typeof ChampSelect>;
export type SupportedChampSelect = z.infer<typeof SupportedChampSelect>;

export const AgentState = z.object({
  lcu: z.enum(["disconnected", "connected"]),
  phase: Phase,
  queueId: z.number().int().nullable(),
  readyCheck: ReadyCheck.nullable(),
  champSelect: ChampSelect.nullable(),
});
export type AgentState = z.infer<typeof AgentState>;
