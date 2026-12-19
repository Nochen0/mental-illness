import { useCallback, useEffect, useMemo, useState } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { FlatList, Keyboard, StyleSheet, TextInput, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { directory } from "../app/services";
import { championIconUrl } from "../champions/ddragon";
import { useChampionData } from "../hooks/useChampionData";
import { colors, fonts, radius } from "../theme/tokens";
import { NO_BAN_ICON_URL, usePalette } from "../theme/mode";
import { NO_BAN_ID } from "../champSelect/derive";
import { AppText } from "./AppText";
import { ChampionTile } from "./ChampionTile";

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

type Entry = { id: number; name: string; iconUrl: string | null; mark: string | null; banned: boolean };
const COLUMNS = 5;
const keyOf = (e: Entry) => String(e.id);

// Owns the search text, so typing only rerenders this component and not the header or the teams.
export function ChampionPicker({ ids, selectedId, onSelect, marks, blockMarked, banned, resetKey, allowNoBan }: Props) {
  const palette = usePalette();
  const { data } = useChampionData();
  const [query, setQuery] = useState("");

  useEffect(() => {
    setQuery("");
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

  const entries = useMemo<Entry[]>(() => {
    const shown = ids ? [...new Set([...ids, ...banned])] : [];
    const known = shown.map((id): Entry => {
      const champion = data?.champions[id];
      return { id, name: champion?.name ?? `Champion #${id}`, iconUrl: data && champion ? championIconUrl(data.version, champion) : null, mark: marks?.get(id) ?? null, banned: banned.has(id) };
    });
    const q = query.trim().toLowerCase();
    const sorted = known.filter((e) => !q || e.name.toLowerCase().includes(q)).sort((a, b) => Number(!a.iconUrl) - Number(!b.iconUrl) || a.name.localeCompare(b.name));
    return allowNoBan && !q && ids ? [{ id: NO_BAN_ID, name: "No ban", iconUrl: NO_BAN_ICON_URL, mark: null, banned: false }, ...sorted] : sorted;
  }, [ids, data, query, marks, banned, allowNoBan]);

  return (
    <View style={styles.root}>
      <View style={styles.search}>
        <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.dim} strokeWidth={2.2} strokeLinecap="round" style={styles.searchIcon}>
          <Circle cx={11} cy={11} r={7} />
          <Path d="M20 20l-3.5-3.5" />
        </Svg>
        <TextInput value={query} onChangeText={setQuery} placeholder="Search champions" placeholderTextColor={colors.dim} autoCapitalize="none" autoCorrect={false} style={[styles.input, { backgroundColor: palette.panel, borderColor: palette.line }]} />
      </View>
      <FlatList
        data={entries}
        keyExtractor={keyOf}
        numColumns={COLUMNS}
        extraData={selectedId}
        style={styles.grid}
        contentContainerStyle={styles.gridContent}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<AppText variant="dim" style={styles.empty}>{ids === null ? "Loading champions…" : "No champion matches."}</AppText>}
        renderItem={({ item }) => <ChampionTile id={item.id} name={item.name} iconUrl={item.iconUrl} selected={item.id === selectedId} mark={item.mark} banned={item.banned} blocked={blockMarked && item.mark !== null} onSelect={select} />}
        ListFooterComponent={Footer}
      />
      <LinearGradient colors={[palette.bg + "00", palette.bg]} style={styles.fadeBottom} pointerEvents="none" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  search: { marginHorizontal: 14, marginTop: 14, height: 44, justifyContent: "center" },
  searchIcon: { position: "absolute", left: 12, zIndex: 1 },
  input: { height: 44, paddingLeft: 38, paddingRight: 12, borderWidth: 1, borderRadius: radius.rs, color: colors.text, fontFamily: fonts.medium, fontSize: 14 },
  grid: { flex: 1, marginTop: 2 },
  gridContent: { paddingHorizontal: 10.5, paddingTop: 12, rowGap: 8 },
  empty: { textAlign: "center", padding: 20 },
  footerSpace: { height: 8 },
  fadeBottom: { position: "absolute", left: 0, right: 0, bottom: 0, height: 22 },
});

const Footer = <View style={styles.footerSpace} />;
