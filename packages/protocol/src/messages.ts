import { z } from "zod";
import { StateEvent } from "./events";
import { PcPrefs, PcPrefsState } from "./prefs";
import { AgentState, PROTOCOL_VERSION } from "./state";

export const PAIR_PATH = "/pair";

// what the pairing QR code carries; the phone posts the secret to pairUrl(url)
export const PairingPayload = z.object({
  v: z.literal(1),
  url: z.string().regex(/^wss?:\/\//),
  secret: z.string().min(1),
});
export type PairingPayload = z.infer<typeof PairingPayload>;

export const pairUrl = (wsUrl: string): string => wsUrl.replace(/^ws/, "http").replace(/\/+$/, "") + PAIR_PATH;

export const PairRequest = z.object({
  secret: z.string().min(1),
  deviceName: z.string().min(1).max(64),
});
export type PairRequest = z.infer<typeof PairRequest>;

export const PairResponse = z.object({
  protocol: z.literal(PROTOCOL_VERSION),
  deviceId: z.string().min(1),
  token: z.string().min(1),
  // the PC's name, for the phone to show; absent from agents that predate it
  hostName: z.string().min(1).max(64).optional(),
});
export type PairResponse = z.infer<typeof PairResponse>;

const championId = z.number().int().positive();
// what the League client uses for "no ban": hovering it and locking it in both carry -1 (seen in a real client recording)
const noBan = z.literal(-1);
const actionId = z.number().int().nonnegative();
const spellId = z.number().int().positive();

export const RunePageInput = z.object({
  name: z.string().min(1).max(32),
  primaryStyleId: z.number().int().positive(),
  subStyleId: z.number().int().positive(),
  selectedPerkIds: z.array(z.number().int().positive()).length(9),
});
export type RunePageInput = z.infer<typeof RunePageInput>;

// a page suggested by the client for my champion and role; the name is whatever summary the client gave, if any
export const RecommendedRunePage = z.object({
  name: z.string().nullable(),
  primaryStyleId: z.number().int().positive(),
  subStyleId: z.number().int().positive(),
  selectedPerkIds: z.array(z.number().int().positive()).length(9),
});
export type RecommendedRunePage = z.infer<typeof RecommendedRunePage>;

// The modes a phone may open a lobby for. Custom games and rotating modes are left to the League client.
export const CREATABLE_QUEUES = [
  { queueId: 420, name: "Ranked Solo/Duo", group: "sr" },
  { queueId: 440, name: "Ranked Flex", group: "sr" },
  { queueId: 400, name: "Normal Draft", group: "sr" },
  { queueId: 450, name: "ARAM", group: "aram" },
  { queueId: 2400, name: "ARAM Mayhem", group: "aram" },
  { queueId: 1750, name: "Arena", group: "arena" },
] as const;
export type QueueGroup = (typeof CREATABLE_QUEUES)[number]["group"];

export const LobbyRole = z.enum(["top", "jungle", "middle", "bottom", "utility", "fill"]);
export type LobbyRole = z.infer<typeof LobbyRole>;

const inviteId = z.string().min(1).max(200);
const puuid = z.string().min(1).max(200);

export const PushToken = z.string().max(200).regex(/^Expo(nent)?PushToken\[[^\]]+\]$/);

export const Command = z.discriminatedUnion("name", [
  z.object({ name: z.literal("accept") }),
  z.object({ name: z.literal("decline") }),
  // the creatable modes the client has enabled right now
  z.object({ name: z.literal("listQueues") }),
  z.object({ name: z.literal("createLobby"), queueId: z.number().int().positive() }),
  z.object({ name: z.literal("leaveLobby") }),
  z.object({ name: z.literal("acceptInvite"), inviteId }),
  z.object({ name: z.literal("declineInvite"), inviteId }),
  z.object({ name: z.literal("listFriends") }),
  z.object({ name: z.literal("inviteFriend"), puuid }),
  z.object({ name: z.literal("kickMember"), puuid }),
  // hands the lead to them
  z.object({ name: z.literal("promoteMember"), puuid }),
  z.object({ name: z.literal("setMemberCanInvite"), puuid, canInvite: z.boolean() }),
  z.object({ name: z.literal("startQueue") }),
  z.object({ name: z.literal("cancelQueue") }),
  z.object({ name: z.literal("setPositions"), first: LobbyRole.nullable(), second: LobbyRole.nullable() }),
  z.object({ name: z.literal("hover"), actionId, championId: z.union([championId, noBan]) }),
  z.object({ name: z.literal("pick"), actionId, championId }),
  z.object({ name: z.literal("ban"), actionId, championId: z.union([championId, noBan]) }),
  z.object({
    name: z.literal("swap"),
    kind: z.enum(["trade", "pickOrder", "position"]),
    op: z.enum(["request", "cancel", "accept", "decline"]),
    id: z.number().int().nonnegative(),
  }),
  z.object({ name: z.literal("setSpells"), spell1Id: spellId, spell2Id: spellId }),
  // every skin of my locked champion
  z.object({ name: z.literal("listSkins") }),
  z.object({ name: z.literal("setSkin"), skinId: z.number().int().positive() }),
  // the wards I own and the one equipped
  z.object({ name: z.literal("listWards") }),
  // id 0 is the default ward
  z.object({ name: z.literal("setWard"), wardId: z.number().int().nonnegative() }),
  z.object({ name: z.literal("listChampions"), kind: z.enum(["owned", "pickable", "bannable"]) }),
  z.object({ name: z.literal("getSpellKeys") }),
  z.object({ name: z.literal("listRunePages") }),
  z.object({ name: z.literal("selectRunePage"), pageId: z.number().int() }),
  z.object({ name: z.literal("saveRunePage"), pageId: z.number().int().optional(), page: RunePageInput }),
  z.object({ name: z.literal("listRecommendedRunes") }),
  // puts a page on the agent's own scratch page and selects it, leaving the player's saved pages alone
  z.object({ name: z.literal("setScratchRunePage"), page: RunePageInput }),
  // replaces the PC's prefs; refused with staleRev unless baseRev is the agent's current rev
  z.object({ name: z.literal("setPrefs"), baseRev: z.number().int().nonnegative(), values: PcPrefs }),
  // which pushes the PC sends this phone; a null token stops them
  z.object({ name: z.literal("setPush"), token: PushToken.nullable(), matchFound: z.boolean(), gameStarted: z.boolean() }),
]);
export type Command = z.infer<typeof Command>;

export const ClientMessage = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("auth"),
    protocol: z.number().int(),
    deviceId: z.string().min(1),
    token: z.string().min(1),
    // the phone takes `events` messages; a flag for the same reason as heartbeat
    batch: z.boolean().optional(),
  }),
  z.object({ type: z.literal("command"), id: z.string().min(1).max(64), command: Command }),
  z.object({ type: z.literal("resync") }),
  z.object({ type: z.literal("ping") }),
]);
export type ClientMessage = z.infer<typeof ClientMessage>;

export const CommandErrorCode = z.enum([
  "unauthenticated",
  "invalid",
  "lcuUnavailable",
  "lcuError",
  "notReadyCheck",
  "notInLobby",
  "cannotCreateLobby",
  "inviteUnavailable",
  "cannotInvite",
  "friendUnavailable",
  "notAllowed",
  "memberUnavailable",
  "notInQueue",
  "cannotStartQueue",
  "notInChampSelect",
  "unsupportedMode",
  "actionNotFound",
  "notYourTurn",
  "typeMismatch",
  "championUnavailable",
  "swapUnavailable",
  "skinUnavailable",
  "wardUnavailable",
  "runePagesFull",
  "staleRev",
]);
export type CommandErrorCode = z.infer<typeof CommandErrorCode>;

export const RunePage = z.object({
  id: z.number().int(),
  name: z.string(),
  primaryStyleId: z.number().int(),
  subStyleId: z.number().int(),
  selectedPerkIds: z.array(z.number().int()),
  isCurrent: z.boolean(),
  isValid: z.boolean(),
  isEditable: z.boolean(),
});
export type RunePage = z.infer<typeof RunePage>;

export const Chroma = z.object({
  id: z.number().int().positive(),
  // the client's full name, which usually starts with the skin's
  name: z.string(),
  unlocked: z.boolean(),
  // CSS hex strings
  colors: z.array(z.string()),
});
export type Chroma = z.infer<typeof Chroma>;

export const Skin = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  // false for skins I cannot choose; they are still listed so the phone can show them greyed
  unlocked: z.boolean(),
  // agents that predate chroma names leave it out
  chromas: z.array(Chroma).default([]),
});
export type Skin = z.infer<typeof Skin>;

export const Ward = z.object({
  id: z.number().int().nonnegative(),
  name: z.string(),
  // the client's asset path for the art
  imagePath: z.string(),
});
export type Ward = z.infer<typeof Ward>;

export const Friend = z.object({
  puuid: z.string().min(1),
  name: z.string(),
  // profile icon
  iconId: z.number().int().nullable().default(null),
  // the client's own word, e.g. "chat", "away", "dnd", "offline"
  availability: z.string(),
  // also the client's word, e.g. "championSelect", "inGame"; null when it did not say
  gameStatus: z.string().nullable().default(null),
});
export type Friend = z.infer<typeof Friend>;

export const CommandData = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("queues"), queueIds: z.array(z.number().int()) }),
  z.object({ kind: z.literal("champions"), championIds: z.array(z.number().int()) }),
  z.object({ kind: z.literal("friends"), friends: z.array(Friend) }),
  // championId says whose list this is, since a champion trade can land while the request is in flight
  z.object({ kind: z.literal("skins"), championId: z.number().int(), skins: z.array(Skin) }),
  // selectedId is null when the client did not say
  z.object({ kind: z.literal("wards"), wards: z.array(Ward), selectedId: z.number().int().nullable() }),
  z.object({ kind: z.literal("runePages"), pages: z.array(RunePage) }),
  z.object({ kind: z.literal("recommendedRunes"), pages: z.array(RecommendedRunePage) }),
  // the keys bound to the two summoner spell slots, null where the client did not say
  z.object({ kind: z.literal("spellKeys"), keys: z.tuple([z.string().nullable(), z.string().nullable()]) }),
  z.object({ kind: z.literal("prefs"), prefs: PcPrefsState }),
]);
export type CommandData = z.infer<typeof CommandData>;

export const ServerMessage = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("authResult"),
    ok: z.boolean(),
    reason: z.enum(["badCredentials", "badVersion", "timeout"]).optional(),
    protocol: z.number().int(),
    // the agent answers pings; a flag, since a protocol bump would lock new phones out of older agents
    heartbeat: z.boolean().optional(),
    // the agent takes setPush; an older one closes the connection on it
    push: z.boolean().optional(),
  }),
  // everything one change on the PC produced, applied together; counts as one step of seq
  z.object({ type: z.literal("events"), seq: z.number().int().positive(), events: z.array(StateEvent) }),
  z.object({ type: z.literal("pong") }),
  // seq is per connection: a snapshot sets it, each event is snapshot seq + n; a gap means the phone should send resync
  z.object({ type: z.literal("state"), seq: z.number().int().nonnegative(), state: AgentState }),
  z.object({ type: z.literal("event"), seq: z.number().int().positive(), event: StateEvent }),
  z.object({
    type: z.literal("commandResult"),
    id: z.string(),
    ok: z.boolean(),
    error: CommandErrorCode.optional(),
    data: CommandData.optional(),
  }),
]);
export type ServerMessage = z.infer<typeof ServerMessage>;

export type ParseResult = { ok: true; message: ClientMessage } | { ok: false; error: string };

export function parseClientMessage(text: string): ParseResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: "not json" };
  }
  const parsed = ClientMessage.safeParse(json);
  return parsed.success ? { ok: true, message: parsed.data } : { ok: false, error: parsed.error.message };
}

export const encodeServerMessage = (message: ServerMessage): string => JSON.stringify(message);
