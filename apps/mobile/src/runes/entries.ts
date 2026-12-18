import type { RecommendedRunePage, RunePage } from "@mental-illness/protocol";
import { PERK_COUNT, type RuneDraft } from "./runes";

// the agent's own page; it is where recommended pages are applied, so it is not listed as one of the player's
export const SCRATCH_PAGE_NAME = "Mobile";

export type RunePageEntry = {
  key: string;
  kind: "recommended" | "mine";
  // the client's id; null for a recommendation, which has no page of its own
  pageId: number | null;
  name: string;
  draft: RuneDraft;
};

const draftOf = (p: { primaryStyleId: number; subStyleId: number; selectedPerkIds: number[] }): RuneDraft => ({
  primaryStyleId: p.primaryStyleId,
  subStyleId: p.subStyleId,
  perkIds: p.selectedPerkIds,
});

// Recommendations come first, as in the client; a recommendation without a name from the client is "Recommended N".
export function buildEntries(recommended: readonly RecommendedRunePage[], mine: readonly RunePage[]): RunePageEntry[] {
  const recs = recommended.map((page, i): RunePageEntry => ({ key: `rec:${i}`, kind: "recommended", pageId: null, name: page.name ?? `Recommended ${i + 1}`, draft: draftOf(page) }));
  const own = mine
    .filter((p) => p.name !== SCRATCH_PAGE_NAME && p.isValid && p.selectedPerkIds.length === PERK_COUNT)
    .map((p): RunePageEntry => ({ key: `page:${p.id}`, kind: "mine", pageId: p.id, name: p.name || "Unnamed page", draft: draftOf(p) }));
  return [...recs, ...own];
}

// What to show before the player picks: the first recommendation, else the page the client has selected.
export function defaultKey(entries: readonly RunePageEntry[], mine: readonly RunePage[]): string | null {
  const first = entries.find((e) => e.kind === "recommended");
  if (first) return first.key;
  const current = mine.find((p) => p.isCurrent && p.name !== SCRATCH_PAGE_NAME);
  return entries.find((e) => e.pageId === current?.id)?.key ?? entries[0]?.key ?? null;
}
