import { memo, useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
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

type Entry = { id: number; name: string; iconUrl: string | number | null; mark: string | null; banned: boolean; offered: boolean };

const NO_BAN: Entry = { id: NO_BAN_ID, name: "No ban", iconUrl: NO_BAN_ICON, mark: null, banned: false, offered: true };
const FIRST_TILES = 35;

// Owns the search text, so typing only rerenders this component and not the header or the teams.
export const ChampionPicker = memo(function ChampionPicker({ ids, onSelect, marks, blockMarked, banned, resetKey, allowNoBan }: Props) {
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
    // Every champion gets a tile, listed or not, so a swap between the ban and pick lists mounts nothing.
    const offered = new Set(ids ? [...ids, ...banned] : []);
    const all = ids ? new Set([...offered, ...Object.keys(data?.champions ?? {}).map(Number)]) : offered;
    const known = [...all].map((id): Entry => {
      const champion = data?.champions[id];
      return { id, name: champion?.name ?? `Champion #${id}`, iconUrl: data && champion ? championIconUrl(data.version, champion) : null, mark: marks?.get(id) ?? null, banned: banned.has(id), offered: offered.has(id) };
    });
    return known.sort((a, b) => Number(!a.iconUrl) - Number(!b.iconUrl) || a.name.localeCompare(b.name));
  }, [ids, data, marks, banned]);

  const entries = useMemo<Entry[]>(() => (allowNoBan ? [NO_BAN, ...sorted] : sorted), [sorted, allowNoBan]);

  // The first screenful mounts a frame ahead of the rest. State, not useDeferredValue: the ids arrive after the first render.
  const [full, setFull] = useState(false);
  const loaded = sorted.length > 0;
  useEffect(() => {
    if (!loaded) return;
    const frame = requestAnimationFrame(() => setFull(true));
    return () => cancelAnimationFrame(frame);
  }, [loaded]);

  const q = query.trim().toLowerCase();
  const matches = (e: Entry) =>
    e.id === NO_BAN_ID ? !q && !shownRole : e.offered && (!q || e.name.toLowerCase().includes(q)) && (!shownRole || roles?.[e.id]?.includes(shownRole) === true);
  let found = 0;

  return (
    <View style={styles.root}>
      <View style={styles.tools}>
        <View style={styles.search}>
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.dim} strokeWidth={2.2} strokeLinecap="round" style={styles.searchIcon}>
            <Circle cx={11} cy={11} r={7} />
            <Path d="M20 20l-3.5-3.5" />
          </Svg>
          <SearchInput value={query} onChangeText={setQuery} />
        </View>
        {roles ? <RoleFilter selected={role} onChange={setRole} /> : null}
      </View>
      {/* A plain wrapping grid, not a FlatList with columns: a FlatList keys each row by the ids in it, so adding or removing one
          champion (the "No ban" tile, or the few that differ between the ban and pick lists) shifts every row and remounts all
          the tiles. Here every tile is keyed by its own id, so only the ones that really change come or go. */}
      <ScrollView style={styles.grid} contentContainerStyle={styles.gridContent} keyboardShouldPersistTaps="handled">
        {(full ? entries : entries.slice(0, FIRST_TILES)).map((e) => {
          const shown = matches(e);
          if (shown) found += 1;
          return (
            <View key={e.id} collapsable={false} style={[styles.cell, !shown && styles.hidden]} pointerEvents={shown ? "auto" : "none"} importantForAccessibility={shown ? "auto" : "no-hide-descendants"}>
              <ChampionTile id={e.id} name={e.name} iconUrl={e.iconUrl} mark={e.mark} banned={e.banned} blocked={blockMarked && e.mark !== null} onSelect={select} />
            </View>
          );
        })}
        {found === 0 ?<AppText variant="dim" style={styles.empty}>{ids === null ? "Loading champions…" : "No champion matches."}</AppText> : null}
      </ScrollView>
      <BottomFade />
    </View>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1 },
  tools: { flexDirection: "row", alignItems: "center", gap: 6, marginHorizontal: 14, marginTop: 8 },
  search: { flex: 1, height: 44, justifyContent: "center" },
  searchIcon: { position: "absolute", left: 12, zIndex: 1 },
  grid: { flex: 1, marginTop: 2 },
  gridContent: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 10.5, paddingTop: 12, paddingBottom: 8, rowGap: 8 },
  // a fixed fifth of the row, so a short last row does not stretch its tiles
  cell: { width: "20%", paddingHorizontal: 3.5 },
  // not display: "none", which drops the native views and rebuilds them on return
  hidden: { position: "absolute", left: 0, top: 0, opacity: 0 },
  empty: { width: "100%", textAlign: "center", padding: 20 },
});
