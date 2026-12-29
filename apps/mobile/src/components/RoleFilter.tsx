import { Pressable, StyleSheet, View } from "react-native";
import { POSITIONS, type Position } from "../champions/roles";
import { usePalette } from "../theme/mode";
import { radius } from "../theme/tokens";
import { RoleIcon } from "./RoleIcon";

type Props = { selected: Position | null; onChange: (role: Position | null) => void };

// Tapping a role filters the grid to it; tapping the selected one again clears the filter.
export function RoleFilter({ selected, onChange }: Props) {
  const palette = usePalette();
  return (
    <View style={styles.row}>
      {POSITIONS.map((p) => (
        <Pressable key={p} accessibilityRole="button" accessibilityLabel={p} accessibilityState={{ selected: selected === p }} onPress={() => onChange(selected === p ? null : p)} style={[styles.button, selected === p && { backgroundColor: palette.panel2 }]}>
          <RoleIcon position={p} size={23} color={selected === p ? "#ffffff" : "#5c5c64"} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  button: { flex: 1, height: 44, borderRadius: radius.rs, alignItems: "center", justifyContent: "center" },
});
