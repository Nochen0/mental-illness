import { Pressable, StyleSheet, View } from "react-native";
import { POSITIONS, type Position } from "../champions/roles";
import { RoleIcon } from "./RoleIcon";

type Props = { selected: Position | null; onChange: (role: Position | null) => void };

// Tapping a role filters the grid to it; tapping the selected one again clears the filter.
export function RoleFilter({ selected, onChange }: Props) {
  return (
    <View style={styles.row}>
      {POSITIONS.map((p) => (
        <Pressable key={p} accessibilityRole="button" accessibilityLabel={p} accessibilityState={{ selected: selected === p }} onPress={() => onChange(selected === p ? null : p)} style={styles.button}>
          <RoleIcon position={p} size={23} color={selected === p ? "#ffffff" : "#5c5c64"} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "center", gap: 10, marginTop: 6, paddingHorizontal: 14 },
  button: { flex: 1, maxWidth: 56, height: 40, alignItems: "center", justifyContent: "center" },
});
