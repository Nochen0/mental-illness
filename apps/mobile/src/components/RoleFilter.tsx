import { Pressable, StyleSheet, View } from "react-native";
import { POSITIONS, type Position } from "../champions/roles";
import { colors, radius } from "../theme/tokens";
import { RoleIcon } from "./RoleIcon";

type Props = { selected: Position | null; onChange: (role: Position | null) => void };

// Tapping a role filters the grid to it; tapping the selected one again clears the filter.
export function RoleFilter({ selected, onChange }: Props) {
  return (
    <View style={styles.row}>
      {POSITIONS.map((p) => (
        <Pressable key={p} accessibilityRole="button" accessibilityLabel={p} accessibilityState={{ selected: selected === p }} onPress={() => onChange(selected === p ? null : p)} style={[styles.button, selected === p && styles.active]}>
          <RoleIcon position={p} size={22} color={selected === p ? colors.text : colors.dim} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "center", gap: 10, marginTop: 10, paddingHorizontal: 14 },
  button: { flex: 1, maxWidth: 56, height: 38, alignItems: "center", justifyContent: "center", borderRadius: radius.tile, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", backgroundColor: "rgba(255,255,255,0.06)" },
  active: { borderColor: colors.accent, backgroundColor: "rgba(229,56,59,0.18)" },
});
