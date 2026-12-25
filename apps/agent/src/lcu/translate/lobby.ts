import { z } from "zod";
import type { Lobby, LobbyMember } from "@mental-illness/protocol";
import { isDraftQueue } from "../../draftQueues";

const RawMember = z.object({
  puuid: z.string().default(""),
  summonerName: z.string().nullish(),
  isLeader: z.boolean().default(false),
  isSpectator: z.boolean().default(false),
  ready: z.boolean().default(false),
  firstPositionPreference: z.string().nullish(),
  secondPositionPreference: z.string().nullish(),
});

const RawLobby = z.object({
  canStartActivity: z.boolean().default(false),
  gameConfig: z.object({
    queueId: z.number().int().nullish(),
    gameMode: z.string().default(""),
    mapId: z.number().int().nullish(),
    isCustom: z.boolean().default(false),
    maxLobbySize: z.number().int().default(0),
    showPositionSelector: z.boolean().default(false),
  }),
  localMember: RawMember,
  members: z.array(RawMember).default([]),
});

// "UNSELECTED" and an empty string both mean no preference
function translatePosition(raw: string | null | undefined): string | null {
  const position = raw?.trim().toLowerCase();
  return !position || position === "unselected" || position === "none" ? null : position;
}

type Member = z.infer<typeof RawMember>;

// a custom lobby takes one role per player; the client can still carry a second one over from a queue lobby
const translatePositions = (m: Member, isCustom: boolean): [string | null, string | null] => [translatePosition(m.firstPositionPreference), isCustom ? null : translatePosition(m.secondPositionPreference)];

// A lobby the player is in; null when the client has none (it answers 404 outside of one).
export function translateLobby(raw: unknown): Lobby | null {
  const parsed = RawLobby.safeParse(raw);
  if (!parsed.success) return null;
  const { gameConfig: config, localMember, members, canStartActivity } = parsed.data;
  const queueId = config.queueId !== null && config.queueId !== undefined && config.queueId > 0 ? config.queueId : null;
  const isLocal = (puuid: string) => puuid !== "" && puuid === localMember.puuid;
  const people: LobbyMember[] = members
    .filter((m) => !m.isSpectator)
    .map((m) => ({ name: m.summonerName?.trim() || null, isLeader: m.isLeader, ready: m.ready, isLocal: isLocal(m.puuid), positions: config.showPositionSelector ? translatePositions(m, config.isCustom) : null }));
  return {
    queueId,
    gameMode: config.gameMode,
    mapId: config.mapId ?? null,
    isCustom: config.isCustom,
    draft: queueId !== null && isDraftQueue(queueId),
    members: people,
    maxMembers: config.maxLobbySize,
    isLeader: localMember.isLeader,
    canStart: canStartActivity,
    positions: config.showPositionSelector ? translatePositions(localMember, config.isCustom) : null,
  };
}
