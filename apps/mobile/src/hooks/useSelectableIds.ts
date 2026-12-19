import { useEffect, useRef, useState } from "react";
import { session } from "../app/services";

type Kind = "bannable" | "pickable";

// The champions the agent says can be banned or picked right now. Refetches when the unavailable set changes.
// Both lists are kept: the other one is fetched ahead of time, so a phase change swaps lists at once. Until the wanted list
// has arrived the last one stays on screen instead of an empty grid.
export function useSelectableIds(kind: Kind, refreshKey: string): number[] | null {
  const [byKind, setByKind] = useState<Partial<Record<Kind, number[]>>>({});
  const [last, setLast] = useState<number[] | null>(null);
  const latest = useRef<Record<Kind, number>>({ bannable: 0, pickable: 0 });
  useEffect(() => {
    // the current kind first, the other one right after
    const kinds: Kind[] = kind === "bannable" ? ["bannable", "pickable"] : ["pickable", "bannable"];
    for (const k of kinds) {
      const request = ++latest.current[k];
      void session.command({ name: "listChampions", kind: k }).then((result) => {
        if (request !== latest.current[k]) return;
        if (!result.ok || result.data?.kind !== "champions") return;
        const championIds = result.data.championIds;
        setByKind((prev) => ({ ...prev, [k]: championIds }));
        if (k === kind) setLast(championIds);
      });
    }
  }, [kind, refreshKey]);
  return byKind[kind] ?? last;
}
