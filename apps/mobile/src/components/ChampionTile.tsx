import { Image } from "expo-image";
import { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, radius } from "../theme/tokens";

type Props = { id: number; name: string; iconUrl: string | null; selected: boolean; onSelect: (id: number) => void };

// Memoized: a tap changes one tile, so the other visible tiles skip rendering. `onSelect` must be stable.
export const ChampionTile = memo(function ChampionTile({ id, name, iconUrl, selected, onSelect }: Props) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={name} onPress={() => onSelect(id)} style={styles.cell}>
      <View style={[styles.icon, selected && styles.selected]}>
        {iconUrl ? <Image source={{ uri: iconUrl }} style={styles.image} contentFit="cover" transition={150} /> : <Text style={styles.placeholder}>?</Text>}
      </View>
      <Text style={[styles.name, selected && styles.nameSelected]} numberOfLines={1}>
        {name}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  cell: { flex: 1, paddingHorizontal: 3.5 },
  icon: { aspectRatio: 1, borderRadius: radius.tile, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel2, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  selected: { borderColor: colors.accent, borderWidth: 2 },
  image: { width: "100%", height: "100%" },
  placeholder: { fontFamily: fonts.monoBold, fontSize: 14, color: colors.dim },
  name: { fontFamily: fonts.semibold, fontSize: 10, color: colors.dim, textAlign: "center", marginTop: 3 },
  nameSelected: { color: colors.text },
});
