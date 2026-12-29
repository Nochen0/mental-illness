import type { PcPrefs, PcPrefsState } from "@mental-illness/protocol";
import { useEffect, useRef, useState } from "react";
import { session } from "../app/services";
import { useSessionSelector } from "../hooks/useSessionSelector";
import { rebasePrefs } from "./rebase";

const DEBOUNCE_MS = 250;

export type PcPrefsStatus = "ready" | "saving" | "offline" | "unsupported";

const MESSAGES: Record<string, string> = {
  notConnected: "Not connected to your PC.",
  staleRev: "Changed from another phone. Showing the PC's current settings.",
  invalid: "The PC refused that setting. Update the desktop app on your PC.",
};

async function send(base: PcPrefsState, wanted: PcPrefs): Promise<string | null> {
  const first = await session.command({ name: "setPrefs", baseRev: base.rev, values: wanted });
  if (first.ok) return null;
  if (first.error !== "staleRev" || first.data?.kind !== "prefs") return MESSAGES[first.error] ?? "Couldn't save. Try again.";
  const current = first.data.prefs;
  const retry = await session.command({ name: "setPrefs", baseRev: current.rev, values: rebasePrefs(current.values, base.values, wanted) });
  return retry.ok ? null : (MESSAGES[retry.error] ?? "Couldn't save. Try again.");
}

// The PC's prefs as the agent last reported them, with this phone's unsaved edit shown on top until the agent confirms it.
export function usePcPrefs() {
  const prefs = useSessionSelector((s) => s.state.prefs);
  const connected = useSessionSelector((s) => s.status.kind === "connected");
  const [draft, setDraft] = useState<PcPrefs | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const base = useRef<PcPrefsState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const edits = useRef(0);

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const update = (change: (values: PcPrefs) => PcPrefs) => {
    if (!prefs) return;
    // the edit is based on what was showing when the user started, even across debounced taps
    base.current ??= prefs;
    const wanted = change(draft ?? prefs.values);
    const edit = ++edits.current;
    setDraft(wanted);
    setError(null);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const from = base.current!;
      base.current = null;
      setSaving(true);
      void send(from, wanted).then((failure) => {
        if (edit !== edits.current) return;
        setSaving(false);
        setDraft(null);
        setError(failure);
      });
    }, DEBOUNCE_MS);
  };

  const status: PcPrefsStatus = !connected ? "offline" : !prefs ? "unsupported" : saving ? "saving" : "ready";
  return { values: draft ?? prefs?.values ?? null, status, error, update };
}
