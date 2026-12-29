import { z } from "zod";
import type { Friend } from "@mental-illness/protocol";

const RawFriend = z.object({
  puuid: z.string().min(1),
  summonerId: z.number().int().positive(),
  gameName: z.string().default(""),
  name: z.string().default(""),
  icon: z.number().int().nullable().catch(null),
  availability: z.string().default("offline"),
  lol: z.object({ gameStatus: z.string().nullable().default(null) }).catch({ gameStatus: null }),
});

export type InvitableFriend = Friend & { summonerId: number };

export function translateFriends(raw: unknown): InvitableFriend[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry) => {
    const parsed = RawFriend.safeParse(entry);
    if (!parsed.success) return [];
    const { puuid, summonerId, gameName, name, icon, availability, lol } = parsed.data;
    return [{ puuid, summonerId, name: gameName.trim() || name.trim(), iconId: icon, availability, gameStatus: lol.gameStatus }];
  });
}
