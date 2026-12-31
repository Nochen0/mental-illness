import { z } from "zod";
import { PcPrefsState } from "./prefs";

// 2 added PC prefs and auto-accept, 3 the game's loading state, 4 leaving the lobby and invites, 5 push notifications; the agent still accepts 1
export const PROTOCOL_VERSION = 5;
export const MIN_PROTOCOL_VERSION = 1;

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

// the game is over and the client is on its stats and honor screens
export const isPostGame = (phase: Phase): boolean => phase === "WaitingForStats" || phase === "PreEndOfGame" || phase === "EndOfGame";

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
  // the champion hovered on an in-progress ban action; 0 when none
  banHover: z.number().int().default(0),
  // true once this player's pick action is completed; championId alone cannot tell, since some modes preset it
  pickLocked: z.boolean().default(false),
  position: z.string(),
  spell1Id: z.number().int(),
  spell2Id: z.number().int(),
  // skin or chroma id (championId * 1000 + n); 0 when unset, and from agents that predate skins
  skinId: z.number().int().default(0),
  isLocal: z.boolean(),
});
export type Player = z.infer<typeof Player>;

export const Ban = z.object({
  cellId: z.number().int(),
  championId: z.number().int(),
  isAlly: z.boolean(),
});
export type Ban = z.infer<typeof Ban>;

// "sent" is my own outgoing request, "received" a teammate's offer to me, "busy" a swap blocked by another one in flight
export const SwapState = z.enum(["available", "sent", "received", "busy", "invalid"]);
export type SwapState = z.infer<typeof SwapState>;

// how long the client leaves a swap request open
export const SWAP_TIMEOUT_MS = 15_000;

// id is what the client's swap endpoints take; cellId is the teammate it is with
export const Swap = z.object({
  id: z.number().int().nonnegative(),
  cellId: z.number().int(),
  state: SwapState,
  // only on a sent or received swap; agents that predate the request timer leave it out
  msLeft: z.number().int().nonnegative().optional(),
});
export type Swap = z.infer<typeof Swap>;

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
  // agents that predate swaps leave these out
  trades: z.array(Swap).default([]),
  pickOrderSwaps: z.array(Swap).default([]),
  positionSwaps: z.array(Swap).default([]),
  // cell ids of each pick turn, in order; agents that predate the draft order leave it out
  pickTurns: z.array(z.array(z.number().int())).default([]),
});

export const UnsupportedChampSelect = z.object({
  supported: z.literal(false),
  queueId: z.number().int(),
});

export const ChampSelect = z.discriminatedUnion("supported", [SupportedChampSelect, UnsupportedChampSelect]);
export type ChampSelect = z.infer<typeof ChampSelect>;
export type SupportedChampSelect = z.infer<typeof SupportedChampSelect>;

// a lane preference: a position name in lower case ("top", "jungle", "middle", "bottom", "utility"), "fill", or null when unset
export const LobbyPosition = z.string().nullable();
// first and second lane preference; "fill" is only ever first and has no second
export const LobbyPositions = z.tuple([LobbyPosition, LobbyPosition]);

export const Rank = z.object({
  // the client's own tier name in lower case, e.g. "gold"; not an enum, so a tier added by a patch doesn't break the phone
  tier: z.string(),
  // 1 to 4; null in tiers without divisions
  division: z.number().int().nullable(),
});
export type Rank = z.infer<typeof Rank>;

// null in a queue means unranked there
export const Ranks = z.object({ solo: Rank.nullable(), flex: Rank.nullable() });
export type Ranks = z.infer<typeof Ranks>;

const RANKED_QUEUES: Record<number, keyof Ranks> = { 420: "solo", 440: "flex" };
export const rankedQueue = (queueId: number | null): keyof Ranks | null => (queueId === null ? null : (RANKED_QUEUES[queueId] ?? null));

export const LobbyMember = z.object({
  // what kickMember and promoteMember take; empty from agents that predate them
  puuid: z.string().default(""),
  name: z.string().nullable(),
  isLeader: z.boolean(),
  ready: z.boolean(),
  isLocal: z.boolean(),
  // null in modes without a position selector, and from agents that predate it
  positions: LobbyPositions.nullable().default(null),
  canInvite: z.boolean().default(false),
  // null until the agent has looked them up, and from agents that predate them
  ranks: Ranks.nullable().default(null),
});
export type LobbyMember = z.infer<typeof LobbyMember>;

// someone invited to my lobby who has not joined; a declined friend can be invited again
export const LobbyInvitee = z.object({
  puuid: z.string(),
  name: z.string().nullable(),
  // profile icon; null until the agent has looked it up
  iconId: z.number().int().nullable().default(null),
  state: z.enum(["pending", "declined"]),
});
export type LobbyInvitee = z.infer<typeof LobbyInvitee>;

export const Lobby = z.object({
  // null for a lobby the client gives no queue to
  queueId: z.number().int().nullable(),
  // the client's own mode name, e.g. "CLASSIC", "ARAM", "CHERRY"
  gameMode: z.string(),
  mapId: z.number().int().nullable(),
  isCustom: z.boolean(),
  // true when champ select in this lobby is one the agent acts on
  draft: z.boolean(),
  members: z.array(LobbyMember),
  maxMembers: z.number().int(),
  isLeader: z.boolean(),
  // what the client says: the leader may press play (false while queueing, or when the party is not ready or the wrong size)
  canStart: z.boolean(),
  // my first and second lane preference, null in modes without a position selector
  positions: LobbyPositions.nullable(),
  canInvite: z.boolean().default(false),
  canKick: z.boolean().default(false),
  // may turn inviting on or off for other members
  canToggleInvites: z.boolean().default(false),
  invited: z.array(LobbyInvitee).default([]),
  // the client's own warning, based on hidden MMR; only in ranked queues
  largeSkillGap: z.boolean().default(false),
  // the members' ranks are too far apart to queue together
  rankGapTooLarge: z.boolean().default(false),
});
export type Lobby = z.infer<typeof Lobby>;

// an open invite to someone else's lobby
export const Invite = z.object({
  id: z.string(),
  // null until the agent has looked the name up
  from: z.string().nullable(),
  queueId: z.number().int().nullable(),
  // the client's own mode name, as in Lobby
  gameMode: z.string(),
  mapId: z.number().int().nullable(),
  // how full the lobby is; null when the inviter isn't a friend, whose status is the only place the client has it
  party: z.object({ size: z.number().int(), max: z.number().int() }).nullable(),
  // false when the client won't let the player join, e.g. for their rank
  canAccept: z.boolean(),
});
export type Invite = z.infer<typeof Invite>;

export const AgentState = z.object({
  lcu: z.enum(["disconnected", "connected"]),
  phase: Phase,
  // only set while the phase is InProgress; null there too when the game has not said, and from agents that predate it
  game: z.enum(["loading", "running"]).nullable().default(null),
  queueId: z.number().int().nullable(),
  readyCheck: ReadyCheck.nullable(),
  champSelect: ChampSelect.nullable(),
  // agents that predate the lobby leave it out
  lobby: Lobby.nullable().default(null),
  // newest first; agents that predate invites leave it out
  invites: z.array(Invite).default([]),
  // only set in the snapshot sent when a phone connects: how long the queue has already run, so a phone that was away keeps the timer
  queueSeconds: z.number().int().nonnegative().nullable().default(null),
  // absent from agents that predate settings sync
  prefs: PcPrefsState.optional(),
  // ready-check timer second at which the agent will accept by itself, null when it won't
  autoAcceptAt: z.number().nullable().default(null),
});
export type AgentState = z.infer<typeof AgentState>;
