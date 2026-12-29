import { z } from "zod";
import type { Rank, Ranks } from "@mental-illness/protocol";

const RawEntry = z.object({ tier: z.string().nullish(), division: z.string().nullish() });
const RawRankedStats = z.object({
  queueMap: z.object({ RANKED_SOLO_5x5: RawEntry.nullish(), RANKED_FLEX_SR: RawEntry.nullish() }),
});

const DIVISIONS: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4 };
// the client goes on reporting division I for these
const NO_DIVISION: ReadonlySet<string> = new Set(["master", "grandmaster", "challenger"]);

function translateRank(entry: z.infer<typeof RawEntry> | null | undefined): Rank | null {
  const tier = entry?.tier?.trim().toLowerCase();
  if (!tier || tier === "none" || tier === "na" || tier === "unranked") return null;
  return { tier, division: NO_DIVISION.has(tier) ? null : (DIVISIONS[entry?.division ?? ""] ?? null) };
}

// null when the answer can't be read, which is not the same as unranked
export function translateRanks(raw: unknown): Ranks | null {
  const parsed = RawRankedStats.safeParse(raw);
  if (!parsed.success) return null;
  const { RANKED_SOLO_5x5: solo, RANKED_FLEX_SR: flex } = parsed.data.queueMap;
  return { solo: translateRank(solo), flex: translateRank(flex) };
}
