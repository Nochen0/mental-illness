import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import type { RunePageEntry } from "../runes/entries";
import { runeImageUrl, treeById, type RunePerk, type RuneTree } from "../runes/runes";
import { colors, fonts } from "../theme/tokens";
import { AppText } from "./AppText";

type Props = { entry: RunePageEntry; edited: boolean; perks: ReadonlyMap<number, RunePerk>; trees: readonly RuneTree[] };

// A rune page on one row: its keystone, its name, the keystone and trees underneath, and a tag for what kind of page it is.
export function RunePageSummary({ entry, edited, perks, trees }: Props) {
  const { draft } = entry;
  const keystone = perks.get(draft.perkIds[0] ?? 0);
  const subtitle = [keystone?.name, [treeById(trees, draft.primaryStyleId)?.name, treeById(trees, draft.subStyleId)?.name].filter(Boolean).join(" / ")].filter(Boolean).join(" · ");
  const secondary = treeById(trees, draft.subStyleId);
  const recommended = entry.kind === "recommended";
  const tag = edited ? (recommended ? "EDITED" : "UNSAVED") : recommended ? "RECOMMENDED" : "MY PAGE";

  return (
    <View style={styles.row}>
      <View style={styles.iconBox}>
        {keystone ? <Image source={{ uri: runeImageUrl(keystone.icon) }} style={styles.icon} contentFit="cover" /> : <View style={styles.icon} />}
        {secondary ? (
          <View style={styles.badge}>
            <Image source={{ uri: runeImageUrl(secondary.icon) }} style={styles.badgeIcon} contentFit="contain" />
          </View>
        ) : null}
      </View>
      <View style={styles.text}>
        <Text style={styles.name} numberOfLines={1}>{entry.name}</Text>
        <AppText variant="mono" style={styles.sub} numberOfLines={1}>{subtitle}</AppText>
      </View>
      <View style={[styles.tag, edited ? styles.tagEdited : recommended && styles.tagRecommended]}>
        <Text style={[styles.tagText, (edited || recommended) && styles.tagTextOn, edited && styles.tagTextEdited]}>{tag}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  iconBox: { width: 38, height: 38 },
  icon: { width: 34, height: 34, borderRadius: 17, backgroundColor: "#000" },
  badge: { position: "absolute", right: 0, bottom: 0, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  badgeIcon: { width: 12, height: 12 },
  text: { flex: 1 },
  name: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.text },
  sub: { fontSize: 10.5, color: colors.dim },
  tag: { borderRadius: 3, paddingHorizontal: 5, paddingVertical: 1, backgroundColor: colors.line },
  tagRecommended: { backgroundColor: colors.accent },
  tagEdited: { backgroundColor: colors.warn },
  tagText: { fontFamily: fonts.monoBold, fontSize: 8.5, color: colors.dim },
  tagTextOn: { color: colors.accentText },
  tagTextEdited: { color: "#000" },
});
