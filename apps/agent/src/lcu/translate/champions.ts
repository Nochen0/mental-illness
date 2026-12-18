import { z } from "zod";

const Ids = z.array(z.number().int());

// the client returns [-1] for bannable-champion-ids most of the time, so callers must not treat it as a real list
export function translateChampionIds(raw: unknown): number[] | null {
  const parsed = Ids.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

const RawPoolEntry = z.object({ id: z.number().int() });

// every champion in the game, owned or not (bans can target any of them); the payload of
// /lol-champ-select/v1/all-grid-champions was never recorded, so only `id` is trusted.
// An empty pool counts as a failed read so a bad parse can never look like "nothing is bannable".
export function translateChampionPool(raw: unknown): number[] | null {
  if (!Array.isArray(raw)) return null;
  const ids = raw.flatMap((entry) => {
    const parsed = RawPoolEntry.safeParse(entry);
    return parsed.success && parsed.data.id > 0 ? [parsed.data.id] : [];
  });
  return ids.length > 0 ? ids : null;
}

const RawOwned = z.object({
  id: z.number().int(),
  freeToPlay: z.boolean().default(false),
  ownership: z.object({ owned: z.boolean().default(false) }).default({ owned: false }),
});

// assumption: free-to-play champions are pickable even when not owned
export function translateOwnedChampionIds(raw: unknown): number[] | null {
  if (!Array.isArray(raw)) return null;
  return raw.flatMap((entry) => {
    const parsed = RawOwned.safeParse(entry);
    return parsed.success && (parsed.data.ownership.owned || parsed.data.freeToPlay) ? [parsed.data.id] : [];
  });
}
