import { useEffect, useRef, useState } from "react";
import { session } from "../app/services";

// The champions the agent says can be banned or picked right now. Refetches when the unavailable set changes.
export function useSelectableIds(kind: "bannable" | "pickable", refreshKey: string): number[] | null {
  const [ids, setIds] = useState<number[] | null>(null);
  const latest = useRef(0);
  useEffect(() => {
    const request = ++latest.current;
    void session.command({ name: "listChampions", kind }).then((result) => {
      if (request !== latest.current) return;
      if (result.ok && result.data?.kind === "champions") setIds(result.data.championIds);
    });
  }, [kind, refreshKey]);
  return ids;
}
