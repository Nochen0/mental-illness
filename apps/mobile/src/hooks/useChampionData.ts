import { useSyncExternalStore } from "react";
import { directory } from "../app/services";
import type { DirectorySnapshot } from "../champions/directory";

export function useChampionData(): DirectorySnapshot {
  return useSyncExternalStore(directory.subscribe, directory.getSnapshot);
}
