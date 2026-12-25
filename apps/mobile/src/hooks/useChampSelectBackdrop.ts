import { useEffect } from "react";
import { championSplashUrl } from "../champions/ddragon";
import { useBackdrop } from "../champSelect/backdropStore";
import type { Focus } from "../champSelect/derive";
import { useChampionData } from "./useChampionData";
import { useSettledArt } from "./useSettledArt";

// The splash follows my own hover on my turn (greyed for bans), or whoever is picking.
export function useChampSelectBackdrop(kind: Focus["kind"], selectedId: number | null, actingChampionId: number | null, skin = 0) {
  const { data } = useChampionData();
  const id = kind === "myBan" || kind === "myPick" || kind === "intent" ? selectedId : actingChampionId;
  const champion = id ? data?.champions[id] : undefined;
  const url = useSettledArt(champion ? championSplashUrl(champion, skin) : null);
  useEffect(() => useBackdrop.getState().set(url, kind === "myBan"), [kind, url]);
  useEffect(() => () => useBackdrop.getState().set(null, false), []);
}
