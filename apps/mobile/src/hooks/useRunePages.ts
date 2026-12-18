import type { RecommendedRunePage, RunePage } from "@mental-illness/protocol";
import { useCallback, useEffect, useMemo, useState } from "react";
import { session } from "../app/services";
import { buildEntries, defaultKey, SCRATCH_PAGE_NAME, type RunePageEntry } from "../runes/entries";
import { sameDraft, type RuneDraft } from "../runes/runes";

const ERRORS: Record<string, string> = {
  notConnected: "Not connected to your PC.",
  runePagesFull: "Your rune pages are full. Delete one in the client, then pick again.",
};

const pageOf = (name: string, draft: RuneDraft) => ({
  name: name.slice(0, 32) || SCRATCH_PAGE_NAME,
  primaryStyleId: draft.primaryStyleId,
  subStyleId: draft.subStyleId,
  selectedPerkIds: [...draft.perkIds],
});

// The recommended pages and the player's own, as one list. Picking a page, and every edit to a recommended one, goes to the client at once
// (a recommendation is applied to the agent's scratch page, so the player's pages are never touched). Edits to the player's own page stay
// a draft until saved. Picking any page drops the edits.
export function useRunePages() {
  const [mine, setMine] = useState<RunePage[] | null>(null);
  const [recommended, setRecommended] = useState<RecommendedRunePage[] | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [edit, setEdit] = useState<{ key: string; draft: RuneDraft } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fail = useCallback((code: string) => setError(ERRORS[code] ?? "Couldn't change your runes. Try again."), []);

  useEffect(() => {
    let alive = true;
    void Promise.all([session.command({ name: "listRunePages" }), session.command({ name: "listRecommendedRunes" })]).then(([own, recs]) => {
      if (!alive) return;
      setMine(own.ok && own.data?.kind === "runePages" ? own.data.pages : []);
      setRecommended(recs.ok && recs.data?.kind === "recommendedRunes" ? recs.data.pages : []);
    });
    return () => {
      alive = false;
    };
  }, []);

  const entries = useMemo(() => (mine && recommended ? buildEntries(recommended, mine) : []), [mine, recommended]);
  const selected = entries.find((e) => e.key === selectedKey) ?? null;

  const apply = useCallback(
    (entry: RunePageEntry, draft: RuneDraft) => {
      const command =
        entry.pageId === null
          ? ({ name: "setScratchRunePage", page: pageOf(entry.name, draft) } as const)
          : ({ name: "selectRunePage", pageId: entry.pageId } as const);
      void session.command(command).then((result) => {
        if (!result.ok) fail(result.error);
      });
    },
    [fail],
  );

  // nothing picked yet: show the first recommendation, and put it on the client so what is shown is what is selected
  useEffect(() => {
    if (!mine || !recommended || selectedKey !== null) return;
    const key = defaultKey(entries, mine);
    if (key === null) return;
    setSelectedKey(key);
    const entry = entries.find((e) => e.key === key);
    if (entry?.kind === "recommended") apply(entry, entry.draft);
  }, [mine, recommended, entries, selectedKey, apply]);

  const draft = selected ? (edit?.key === selected.key ? edit.draft : selected.draft) : null;
  const dirty = !!selected && !!draft && !sameDraft(draft, selected.draft);

  const select = useCallback(
    (key: string) => {
      const entry = entries.find((e) => e.key === key);
      if (!entry) return;
      setEdit(null);
      setError(null);
      setSelectedKey(key);
      apply(entry, entry.draft);
    },
    [entries, apply],
  );

  const change = useCallback(
    (update: (d: RuneDraft) => RuneDraft) => {
      if (!selected || !draft) return;
      const next = update(draft);
      if (next === draft) return;
      setEdit({ key: selected.key, draft: next });
      setError(null);
      if (selected.kind === "recommended") apply(selected, next);
    },
    [selected, draft, apply],
  );

  const reset = useCallback(() => {
    if (!selected) return;
    setEdit(null);
    setError(null);
    if (selected.kind === "recommended") apply(selected, selected.draft);
  }, [selected, apply]);

  const save = useCallback(() => {
    if (!selected || !draft || selected.pageId === null || saving) return;
    const { pageId } = selected;
    setSaving(true);
    setError(null);
    void session.command({ name: "saveRunePage", pageId, page: pageOf(selected.name, draft) }).then((result) => {
      setSaving(false);
      if (!result.ok) return fail(result.error);
      setMine((prev) => prev?.map((p) => (p.id === pageId ? { ...p, primaryStyleId: draft.primaryStyleId, subStyleId: draft.subStyleId, selectedPerkIds: [...draft.perkIds] } : p)) ?? prev);
      setEdit(null);
    });
  }, [selected, draft, saving, fail]);

  return { entries, selected, draft, dirty, loading: mine === null || recommended === null, saving, error, select, change, reset, save };
}
