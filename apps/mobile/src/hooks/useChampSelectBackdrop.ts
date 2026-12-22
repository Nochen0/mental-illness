import { useEffect } from "react";
import { championSplashUrl } from "../champions/ddragon";
import { useBackdrop } from "../champSelect/backdropStore";
import type { Focus } from "../champSelect/derive";
import { useChampionData } from "./useChampionData";

// The splash follows my own hover on my turn (greyed for bans), or whoever is picking.
export function useChampSelectBackdrop(kind: Focus["kind"], selectedId: number | null, actingChampionId: number | null, skin = 0) {
  const { data } = useChampionData();
  useEffect(() => {
    const id = kind === "myBan" || kind === "myPick" || kind === "intent" ? selectedId : actingChampionId;
    const champion = id ? data?.champions[id] : undefined;
    useBackdrop.getState().set(champion ? championSplashUrl(champion, skin) : null, kind === "myBan");
  }, [kind, selectedId, actingChampionId, skin, data]);
  useEffect(() => () => useBackdrop.getState().set(null, false), []);
}
