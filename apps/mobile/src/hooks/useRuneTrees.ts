import { useEffect, useMemo, useState } from "react";
import { fetchRuneTrees, perkIndex, type RuneTree } from "../runes/runes";
import { useChampionData } from "./useChampionData";

const loads = new Map<string, Promise<RuneTree[] | null>>();

// The rune trees of the current game version from Data Dragon, fetched once per version. Null until they arrive.
export function useRuneTrees() {
  const version = useChampionData().data?.version ?? null;
  const [trees, setTrees] = useState<RuneTree[] | null>(null);

  useEffect(() => {
    if (!version) return;
    let alive = true;
    let load = loads.get(version);
    if (!load) {
      load = fetchRuneTrees(fetch, version).catch(() => null);
      loads.set(version, load);
    }
    void load.then((result) => {
      if (!result) loads.delete(version);
      if (alive) setTrees(result);
    });
    return () => {
      alive = false;
    };
  }, [version]);

  const perks = useMemo(() => (trees ? perkIndex(trees) : null), [trees]);
  return { trees, perks };
}
