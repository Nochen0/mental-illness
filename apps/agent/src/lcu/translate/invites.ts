import { z } from "zod";
import type { Invite } from "@mental-illness/protocol";

const RawInvite = z.object({
  invitationId: z.string().min(1),
  fromPuuid: z.string().default(""),
  fromSummonerName: z.string().nullish(),
  state: z.string(),
  // epoch milliseconds, sent as a string
  timestamp: z.coerce.number().catch(0),
  canAcceptInvitation: z.boolean().default(false),
  gameConfig: z.object({ queueId: z.number().int().nullish(), gameMode: z.string().default(""), mapId: z.number().int().nullish() }).default({}),
});

const RawFriend = z.object({ puuid: z.string().min(1), lol: z.object({ pty: z.string().min(1) }) });
const RawParty = z.object({ queueId: z.number().int(), maxPlayers: z.number().int().positive(), summonerPuuids: z.array(z.string()).min(1) });

export type FriendParty = { queueId: number; size: number; max: number };

// The lobby a friend is in, from their chat status, where it is JSON inside a string; null when they are in none.
export function translateFriendParty(raw: unknown): FriendParty | null {
  const friend = RawFriend.safeParse(raw);
  if (!friend.success) return null;
  try {
    const party = RawParty.safeParse(JSON.parse(friend.data.lol.pty));
    return party.success ? { queueId: party.data.queueId, size: party.data.summonerPuuids.length, max: party.data.maxPlayers } : null;
  } catch {
    return null;
  }
}

// Open invites, newest first. Entries are parsed one by one so an odd one doesn't hide the rest.
export function translateInvites(
  raw: unknown,
  nameOf: (puuid: string) => string | null = () => null,
  partyOf: (puuid: string) => FriendParty | null = () => null,
): Invite[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .flatMap((entry) => {
      const parsed = RawInvite.safeParse(entry);
      return parsed.success && parsed.data.state === "Pending" ? [parsed.data] : [];
    })
    .sort((a, b) => b.timestamp - a.timestamp)
    .map((i) => ({ ...i, party: partyOf(i.fromPuuid) }))
    .map((i) => ({
      id: i.invitationId,
      from: i.fromSummonerName?.trim() || nameOf(i.fromPuuid),
      queueId: i.gameConfig.queueId && i.gameConfig.queueId > 0 ? i.gameConfig.queueId : null,
      gameMode: i.gameConfig.gameMode,
      mapId: i.gameConfig.mapId ?? null,
      // another queue means the inviter's status is about a different lobby, or not up to date yet
      party: i.party && i.party.queueId === i.gameConfig.queueId ? { size: i.party.size, max: i.party.max } : null,
      canAccept: i.canAcceptInvitation,
    }));
}

const RawSummoner = z.object({ gameName: z.string(), profileIconId: z.number().int().nullable().catch(null) });

export type Summoner = { name: string; iconId: number | null };

export function translateSummoner(raw: unknown): Summoner | null {
  const parsed = RawSummoner.safeParse(raw);
  const name = parsed.success ? parsed.data.gameName.trim() : "";
  return parsed.success && name ? { name, iconId: parsed.data.profileIconId } : null;
}
