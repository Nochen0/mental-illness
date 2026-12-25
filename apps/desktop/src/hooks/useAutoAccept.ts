import type { AutoAcceptPrefs, PcPrefsState } from "@mental-illness/protocol";
import { useState } from "react";
import { agentRequest } from "../agentApi";

type Reply = { ok: boolean; error?: string; prefs: PcPrefsState };

const write = (from: PcPrefsState, patch: Partial<AutoAcceptPrefs>) =>
  agentRequest<Reply>("PUT", "/prefs", {
    baseRev: from.rev,
    values: { ...from.values, autoAccept: { ...from.values.autoAccept, ...patch } },
  });

export function useAutoAccept(prefs: PcPrefsState, refresh: () => Promise<void>) {
  const [error, setError] = useState<string | null>(null);

  const update = async (patch: Partial<AutoAcceptPrefs>) => {
    try {
      let { body } = await write(prefs, patch);
      // a phone changed it first: re-apply just our change on top
      if (body.error === "staleRev") ({ body } = await write(body.prefs, patch));
      setError(body.ok ? null : "Could not save that setting.");
    } catch {
      setError("Could not reach the agent.");
    }
    await refresh();
  };

  return { auto: prefs.values.autoAccept, error, update };
}
