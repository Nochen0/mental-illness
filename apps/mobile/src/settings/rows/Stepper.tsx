import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, radius } from "../../theme/tokens";

type Props = { value: number; min: number; max: number; unit: string; label: string; onChange: (value: number) => void };

export function Stepper({ value, min, max, unit, label, onChange }: Props) {
  return (
    <View style={styles.row} accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ min, max, now: value }}>
      <Pressable accessibilityLabel={`Less ${label}`} disabled={value <= min} onPress={() => onChange(value - 1)} style={[styles.button, value <= min && styles.off]} hitSlop={6}>
        <Text style={styles.sign}>−</Text>
      </Pressable>
      <Text style={styles.value}>{`${value}${unit}`}</Text>
      <Pressable accessibilityLabel={`More ${label}`} disabled={value >= max} onPress={() => onChange(value + 1)} style={[styles.button, value >= max && styles.off]} hitSlop={6}>
        <Text style={styles.sign}>+</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  button: { width: 34, height: 34, borderRadius: radius.rs, borderWidth: 1, borderColor: colors.lineHi, alignItems: "center", justifyContent: "center" },
  off: { borderColor: colors.line, opacity: 0.4 },
  sign: { fontFamily: fonts.bold, fontSize: 18, color: colors.text, lineHeight: 20 },
  value: { minWidth: 34, textAlign: "center", fontFamily: fonts.monoBold, fontSize: 15, color: colors.text },
});
