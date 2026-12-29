import { z } from "zod";
import { rankedQueue, type Lobby, type LobbyInvitee, type LobbyMember, type Ranks } from "@mental-illness/protocol";
import { isDraftQueue } from "../../draftQueues";

const RawMember = z.object({
  puuid: z.string().default(""),
  summonerName: z.string().nullish(),
  isLeader: z.boolean().default(false),
  isSpectator: z.boolean().default(false),
  ready: z.boolean().default(false),
  firstPositionPreference: z.string().nullish(),
  secondPositionPreference: z.string().nullish(),
  allowedInviteOthers: z.boolean().default(false),
  allowedKickOthers: z.boolean().default(false),
  allowedToggleInvite: z.boolean().default(false),
});

const RawInvitation = z.object({ toPuuid: z.string().min(1), toSummonerName: z.string().nullish(), state: z.string() });
// accepted, kicked and failed ones are left out
const INVITEE_STATES: Record<string, LobbyInvitee["state"]> = { Requested: "pending", Pending: "pending", Declined: "declined" };

const RawRestrictions = z.array(z.object({ restrictionCode: z.string().catch("") }).catch({ restrictionCode: "" })).catch([]);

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
  invitations: z.array(z.unknown()).catch([]),
  warnings: RawRestrictions,
  restrictions: RawRestrictions,
});

const SKILL_GAP_WARNING = "MmrStandardDeviationTooLarge";
const RANK_GAP_RESTRICTION = "TeamDivisionRestriction";

// "UNSELECTED" and an empty string both mean no preference
function translatePosition(raw: string | null | undefined): string | null {
  const position = raw?.trim().toLowerCase();
  return !position || position === "unselected" || position === "none" ? null : position;
}

type Member = z.infer<typeof RawMember>;

// a custom lobby takes one role per player; the client can still carry a second one over from a queue lobby
const translatePositions = (m: Member, isCustom: boolean): [string | null, string | null] => [translatePosition(m.firstPositionPreference), isCustom ? null : translatePosition(m.secondPositionPreference)];

function translateInvited(raw: unknown[], members: Member[], nameOf: (puuid: string) => string | null, iconOf: (puuid: string) => number | null): LobbyInvitee[] {
  const joined = new Set(members.map((m) => m.puuid));
  return raw.flatMap((entry) => {
    const parsed = RawInvitation.safeParse(entry);
    if (!parsed.success) return [];
    const { toPuuid: puuid, toSummonerName, state: rawState } = parsed.data;
    const state = INVITEE_STATES[rawState];
    return state && !joined.has(puuid) ? [{ puuid, name: toSummonerName?.trim() || nameOf(puuid), iconId: iconOf(puuid), state }] : [];
  });
}

// A lobby the player is in; null when the client has none (it answers 404 outside of one).
export function translateLobby(
  raw: unknown,
  nameOf: (puuid: string) => string | null = () => null,
  ranksOf: (puuid: string) => Ranks | null = () => null,
  iconOf: (puuid: string) => number | null = () => null,
): Lobby | null {
  const parsed = RawLobby.safeParse(raw);
  if (!parsed.success) return null;
  const { gameConfig: config, localMember, members, invitations, warnings, restrictions, canStartActivity } = parsed.data;
  const queueId = config.queueId !== null && config.queueId !== undefined && config.queueId > 0 ? config.queueId : null;
  const isLocal = (puuid: string) => puuid !== "" && puuid === localMember.puuid;
  const people: LobbyMember[] = members
    .filter((m) => !m.isSpectator)
    .map((m) => ({ puuid: m.puuid, name: m.summonerName?.trim() || nameOf(m.puuid), isLeader: m.isLeader, ready: m.ready, isLocal: isLocal(m.puuid), positions: config.showPositionSelector ? translatePositions(m, config.isCustom) : null, canInvite: m.allowedInviteOthers, ranks: ranksOf(m.puuid) }));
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
    canInvite: localMember.allowedInviteOthers,
    canKick: localMember.allowedKickOthers,
    canToggleInvites: localMember.allowedToggleInvite,
    invited: translateInvited(invitations, members, nameOf, iconOf),
    // the client has shown this warning in normal modes by mistake
    largeSkillGap: rankedQueue(queueId) !== null && warnings.some((w) => w.restrictionCode === SKILL_GAP_WARNING),
    // canStartActivity stays true with this one
    rankGapTooLarge: rankedQueue(queueId) !== null && restrictions.some((r) => r.restrictionCode === RANK_GAP_RESTRICTION),
  };
}
