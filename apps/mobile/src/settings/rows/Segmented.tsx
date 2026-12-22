import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, radius } from "../../theme/tokens";

export type SegmentOption<T extends string> = { value: T; label: string; badge?: string };

type Props<T extends string> = { options: readonly SegmentOption<T>[]; value: T; onChange: (value: T) => void };

export function Segmented<T extends string>({ options, value, onChange }: Props<T>) {
  return (
    <View style={styles.track} accessibilityRole="radiogroup">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => !selected && onChange(o.value)}
            style={[styles.option, selected && styles.selected]}
          >
            <Text style={[styles.text, selected && styles.selectedText]}>{o.label}</Text>
            {o.badge ? <Text style={styles.badge}>{o.badge}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: "row", gap: 4, padding: 3, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line, borderRadius: radius.r },
  option: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 9, borderRadius: radius.rs, gap: 2 },
  selected: { backgroundColor: colors.accent },
  text: { fontFamily: fonts.bold, fontSize: 13, color: colors.dim },
  selectedText: { color: colors.accentText },
  badge: { fontFamily: fonts.monoBold, fontSize: 8.5, letterSpacing: 0.8, color: colors.warn, textTransform: "uppercase" },
});
