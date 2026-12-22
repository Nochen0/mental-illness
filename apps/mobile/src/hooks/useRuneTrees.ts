import { useEffect, useMemo } from "react";
import { directory } from "../app/services";
import { perkIndex } from "../runes/runes";
import { useChampionData } from "./useChampionData";

// The rune trees, saved on the phone by the directory. Null until they have arrived once.
export function useRuneTrees() {
  const { runes: trees, data } = useChampionData();
  const version = data?.version ?? null;

  // Opening the runes without any retries a fetch that failed earlier.
  useEffect(() => {
    if (!trees && version) void directory.refresh();
  }, [trees, version]);

  const perks = useMemo(() => (trees ? perkIndex(trees) : null), [trees]);
  return { trees, perks };
}
