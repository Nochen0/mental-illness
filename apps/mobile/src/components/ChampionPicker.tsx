import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { Keyboard, ScrollView, StyleSheet, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { directory } from "../app/services";
import { championIconUrl } from "../champions/ddragon";
import type { Position } from "../champions/roles";
import { useChampionData } from "../hooks/useChampionData";
import { colors } from "../theme/tokens";
import { NO_BAN_ICON } from "../theme/mode";
import { NO_BAN_ID } from "../champSelect/derive";
import { AppText } from "./AppText";
import { BottomFade } from "./BottomFade";
import { ChampionTile } from "./ChampionTile";
import { RoleFilter } from "./RoleFilter";
import { SearchInput } from "./SearchInput";

type Props = {
  ids: number[] | null;
  selectedId: number | null;
  onSelect: (id: number) => void;
  // Champions a teammate is hovering (id -> their role), when banning. They are dimmed and not tappable if `blockMarked`.
  marks: ReadonlyMap<number, string> | null;
  blockMarked: boolean;
  // Banned champions are shown greyed and slashed, in place among the rest, and cannot be tapped.
  banned: ReadonlySet<number>;
  // When this changes (a new phase, or a ban or pick went through) the search is cleared and the keyboard closed.
  resetKey: string;
  // Adds a selectable "No ban" tile first in the grid (when banning and not searching).
  allowNoBan: boolean;
};

type Entry = { id: number; name: string; iconUrl: string | number | null; mark: string | null; banned: boolean };

// Owns the search text, so typing only rerenders this component and not the header or the teams.
export function ChampionPicker({ ids, selectedId, onSelect, marks, blockMarked, banned, resetKey, allowNoBan }: Props) {
  const { data, roles } = useChampionData();
  const [query, setQuery] = useState("");
  const [role, setRole] = useState<Position | null>(null);

  useEffect(() => {
    setQuery("");
    setRole(null);
    Keyboard.dismiss();
  }, [resetKey]);

  // Stable, so the memoized tiles don't rerender; a tap closes the keyboard and keeps the search.
  const select = useCallback(
    (id: number) => {
      Keyboard.dismiss();
      onSelect(id);
    },
    [onSelect],
  );

  // An id we have no data for (patch day) triggers one throttled refresh of the champion data.
  useEffect(() => {
    if (ids) directory.noteIds(ids);
  }, [ids, data?.version]);

  // The role button highlights at once; the grid follows with the deferred value, so a tap never waits on mounting tiles.
  const shownRole = useDeferredValue(role);

  // Sorted once per data change, never on a filter change.
  const sorted = useMemo<Entry[]>(() => {
    // Tiles are keyed by champion id, so when the ban list and the pick list swap, the champions they share stay mounted and only
    // the ones that differ come or go.
    const shown = ids ? [...new Set([...ids, ...banned])] : [];
    const known = shown.map((id): Entry => {
      const champion = data?.champions[id];
      return { id, name: champion?.name ?? `Champion #${id}`, iconUrl: data && champion ? championIconUrl(data.version, champion) : null, mark: marks?.get(id) ?? null, banned: banned.has(id) };
    });
    return known.sort((a, b) => Number(!a.iconUrl) - Number(!b.iconUrl) || a.name.localeCompare(b.name));
  }, [ids, data, marks, banned]);

  // Only the tiles that enter or leave the filter mount or unmount; the ones in both groups are untouched.
  const entries = useMemo<Entry[]>(() => {
    const q = query.trim().toLowerCase();
    const matching = sorted.filter((e) => (!q || e.name.toLowerCase().includes(q)) && (!shownRole || roles?.[e.id]?.includes(shownRole)));
    return allowNoBan && !q && !shownRole ? [{ id: NO_BAN_ID, name: "No ban", iconUrl: NO_BAN_ICON, mark: null, banned: false }, ...matching] : matching;
  }, [sorted, query, shownRole, roles, allowNoBan]);

  return (
    <View style={styles.root}>
      <View style={styles.search}>
        <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.dim} strokeWidth={2.2} strokeLinecap="round" style={styles.searchIcon}>
          <Circle cx={11} cy={11} r={7} />
          <Path d="M20 20l-3.5-3.5" />
        </Svg>
        <SearchInput value={query} onChangeText={setQuery} />
      </View>
      {roles ? <RoleFilter selected={role} onChange={setRole} /> : null}
      {/* A plain wrapping grid, not a FlatList with columns: a FlatList keys each row by the ids in it, so adding or removing one
          champion (the "No ban" tile, or the few that differ between the ban and pick lists) shifts every row and remounts all
          the tiles. Here every tile is keyed by its own id, so only the ones that really change come or go. */}
      <ScrollView style={styles.grid} contentContainerStyle={styles.gridContent} keyboardShouldPersistTaps="handled">
        {entries.map((e) => (
          <ChampionTile key={e.id} id={e.id} name={e.name} iconUrl={e.iconUrl} selected={e.id === selectedId} mark={e.mark} banned={e.banned} blocked={blockMarked && e.mark !== null} onSelect={select} />
        ))}
        {entries.length === 0 ? <AppText variant="dim" style={styles.empty}>{ids === null ? "Loading champions…" : "No champion matches."}</AppText> : null}
      </ScrollView>
      <BottomFade />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  search: { marginHorizontal: 14, marginTop: 14, height: 44, justifyContent: "center" },
  searchIcon: { position: "absolute", left: 12, zIndex: 1 },
  grid: { flex: 1, marginTop: 2 },
  gridContent: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 10.5, paddingTop: 12, paddingBottom: 8, rowGap: 8 },
  empty: { width: "100%", textAlign: "center", padding: 20 },
});
