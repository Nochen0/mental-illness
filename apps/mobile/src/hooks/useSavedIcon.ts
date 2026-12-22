import { useSyncExternalStore } from "react";
import { directory } from "../app/services";
import { clientIconKey } from "../champSelect/clientIcons";

// The phone's copy of a client icon, or its URL until there is one. Rerenders only when that changes.
export function useSavedIcon(url: string): string {
  return useSyncExternalStore(directory.subscribe, () => directory.getSnapshot().icons[clientIconKey(url)] ?? url);
}
