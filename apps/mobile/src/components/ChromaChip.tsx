import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "../theme/tokens";

type Props = { label: string; swatch: readonly string[]; selected: boolean; locked: boolean; onPress: () => void };

export function ChromaChip({ label, swatch, selected, locked, onPress }: Props) {
  const first = swatch[0] ?? colors.lineHi;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={locked ? `${label}, not owned` : label} accessibilityState={{ selected, disabled: locked }} disabled={locked} onPress={onPress} style={[styles.chip, selected && styles.selected, locked && styles.locked]}>
      <View style={styles.dot}>
        <View style={[styles.half, { backgroundColor: locked ? colors.lineHi : first }]} />
        <View style={[styles.half, { backgroundColor: locked ? colors.lineHi : (swatch[1] ?? first) }]} />
      </View>
      <Text style={[styles.name, selected && styles.nameSelected]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: "row", alignItems: "center", gap: 7, height: 34, paddingHorizontal: 10, borderRadius: 17, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel },
  selected: { borderColor: colors.accent },
  locked: { opacity: 0.45 },
  dot: { flexDirection: "row", width: 16, height: 16, borderRadius: 8, overflow: "hidden" },
  half: { flex: 1 },
  name: { fontFamily: fonts.semibold, fontSize: 12, color: colors.dim },
  nameSelected: { color: colors.text },
});
