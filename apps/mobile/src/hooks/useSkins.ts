import { useEffect, useState } from "react";
import type { Skin } from "@mental-illness/protocol";
import { session } from "../app/services";
import { ownedFirst } from "../champions/skins";

const ATTEMPTS = 6;
const RETRY_MS = 500;
const NONE: readonly Skin[] = [];

// Every skin of my locked champion, usable ones first. Stays empty against an agent without skin support.
// `loading` ends when the list arrives or the retries run out.
export function useSkins(championId: number): { skins: readonly Skin[]; loading: boolean } {
  const [list, setList] = useState<{ championId: number; skins: readonly Skin[] } | null>(null);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = (attempt: number) => {
      void session.command({ name: "listSkins" }).then((result) => {
        if (!alive) return;
        const data = result.ok && result.data?.kind === "skins" ? result.data : null;
        if (data && data.championId === championId && data.skins.length > 0) setList({ championId, skins: ownedFirst(data.skins) });
        // the client fills its list a moment after the lock, and a trade takes a moment to reach it
        else if (attempt < ATTEMPTS) timer = setTimeout(() => load(attempt + 1), RETRY_MS);
        else setList({ championId, skins: NONE });
      });
    };
    load(1);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [championId]);

  return list?.championId === championId ? { skins: list.skins, loading: false } : { skins: NONE, loading: true };
}
