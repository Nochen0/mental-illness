import type { PcPrefs } from "@mental-illness/protocol";

type Section = Record<string, unknown>;

// After a staleRev: keep what someone else changed, and lay only the fields this phone changed on top.
export function rebasePrefs(current: PcPrefs, base: PcPrefs, wanted: PcPrefs): PcPrefs {
  const out = { ...current } as Record<string, Section>;
  for (const key of Object.keys(wanted) as (keyof PcPrefs)[]) {
    const mine = wanted[key] as Section;
    const before = base[key] as Section;
    const merged: Section = { ...(current[key] as Section) };
    for (const field of Object.keys(mine)) if (mine[field] !== before[field]) merged[field] = mine[field];
    out[key] = merged;
  }
  return out as PcPrefs;
}
