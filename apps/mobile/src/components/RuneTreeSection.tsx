import { Image } from "expo-image";
import { Pressable, StyleSheet, View } from "react-native";
import { useChampionData } from "../hooks/useChampionData";
import { FALLBACK_TREE_COLOR, runeImageUrl, SECONDARY_END, PRIMARY_COUNT, SHARD_RING, SHARD_ROWS, shardImageUrl, TREE_COLORS, type RuneDraft, type RuneTree } from "../runes/runes";
import { AppText } from "./AppText";
import { RuneRow, RUNE_COLUMN } from "./RuneRow";
import { RunePerk } from "./RunePerk";

type Props = {
  role: "primary" | "sub";
  tree: RuneTree;
  trees: readonly RuneTree[];
  draft: RuneDraft;
  onTree: (id: number) => void;
  onPerk: (id: number) => void;
  onShard: (row: number, id: number) => void;
};

const colorOf = (id: number) => TREE_COLORS[id] ?? FALLBACK_TREE_COLOR;

// One tree of a rune page in the client's layout: the tree's emblem and a row of trees to switch to, then the rows on a vertical
// line. The primary tree shows its keystones and three minor rows; the secondary shows its minor rows and then the stat shards.
export function RuneTreeSection({ role, tree, trees, draft, onTree, onPerk, onShard }: Props) {
  const { icons } = useChampionData();
  const primary = role === "primary";
  const color = colorOf(tree.id);
  const choices = primary ? trees : trees.filter((t) => t.id !== draft.primaryStyleId);
  const chosen = new Set(draft.perkIds);
  const subPicks = draft.perkIds.slice(PRIMARY_COUNT, SECONDARY_END);
  const minorRows = tree.slots.slice(1);

  return (
    <View>
      <View style={[styles.line, { backgroundColor: color }]} />
      <View style={styles.head}>
        <View style={[styles.emblem, { borderColor: color }]}>
          <Image source={{ uri: runeImageUrl(tree.icon) }} style={styles.emblemIcon} contentFit="contain" />
        </View>
        <View style={styles.trees}>
          {choices.map((t) => (
            <Pressable key={t.id} onPress={() => onTree(t.id)} accessibilityRole="button" accessibilityLabel={t.name} accessibilityState={{ selected: t.id === tree.id }} style={[styles.tree, t.id === tree.id && { borderColor: colorOf(t.id) }]}>
              <Image source={{ uri: runeImageUrl(t.icon) }} style={[styles.treeIcon, t.id !== tree.id && styles.treeIconOff]} contentFit="contain" />
            </Pressable>
          ))}
        </View>
      </View>
      {primary ? (
        <View style={styles.label}>
          <AppText variant="mono" style={[styles.labelText, { color }]}>KEYSTONES</AppText>
          <View style={[styles.labelLine, { backgroundColor: color }]} />
        </View>
      ) : null}
      {primary ? (
        <RuneRow color={color} lit columns={tree.slots[0]!.length} height={72} divider={false}>
          {tree.slots[0]!.map((perk) => (
            <RunePerk key={perk.id} uri={runeImageUrl(perk.icon)} kind="keystone" on={chosen.has(perk.id)} ringColor={color} label={perk.name} onPress={() => onPerk(perk.id)} />
          ))}
        </RuneRow>
      ) : null}
      {minorRows.map((row, i) => (
        <RuneRow key={i} color={color} lit={primary || row.some((p) => subPicks.includes(p.id))} columns={3} height={58} divider={primary || i > 0}>
          {row.map((perk) => (
            <RunePerk key={perk.id} uri={runeImageUrl(perk.icon)} kind="minor" on={chosen.has(perk.id)} ringColor={color} label={perk.name} onPress={() => onPerk(perk.id)} />
          ))}
        </RuneRow>
      ))}
      {primary
        ? null
        : SHARD_ROWS.map((row, i) => (
            <RuneRow key={`shard${i}`} color={color} lit columns={3} height={46} divider>
              {row.map((shard) => (
                <RunePerk key={shard.id} uri={shardImageUrl(shard, icons)} kind="shard" on={draft.perkIds[SECONDARY_END + i] === shard.id} ringColor={SHARD_RING} label={shard.name} onPress={() => onShard(i, shard.id)} />
              ))}
            </RuneRow>
          ))}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { position: "absolute", left: RUNE_COLUMN / 2 - 1, top: 62, bottom: 18, width: 2, opacity: 0.6 },
  head: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  emblem: { width: RUNE_COLUMN, height: RUNE_COLUMN, borderRadius: RUNE_COLUMN / 2, borderWidth: 2, alignItems: "center", justifyContent: "center", backgroundColor: "#09090a" },
  emblemIcon: { width: 30, height: 30 },
  trees: { flex: 1, flexDirection: "row", justifyContent: "center", gap: 4 },
  tree: { width: 46, height: 46, borderRadius: 23, borderWidth: 1.5, borderColor: "transparent", alignItems: "center", justifyContent: "center" },
  treeIcon: { width: 32, height: 32 },
  treeIconOff: { opacity: 0.6 },
  label: { marginLeft: RUNE_COLUMN, paddingLeft: 4, flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
  labelText: { fontSize: 10, letterSpacing: 1.5 },
  labelLine: { flex: 1, height: 1, opacity: 0.5 },
});
