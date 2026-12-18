import { useEffect, useState } from "react";
import { session } from "../app/services";

export type SpellKeys = readonly [string | null, string | null];

const UNKNOWN: SpellKeys = [null, null];

// The keys bound to the two spell slots, asked of the League client once. Null where the client did not say, in which
// case the app shows no key label at all.
export function useSpellKeys(): SpellKeys {
  const [keys, setKeys] = useState<SpellKeys>(UNKNOWN);
  useEffect(() => {
    let alive = true;
    void session.command({ name: "getSpellKeys" }).then((result) => {
      if (alive && result.ok && result.data?.kind === "spellKeys") setKeys(result.data.keys);
    });
    return () => {
      alive = false;
    };
  }, []);
  return keys;
}
