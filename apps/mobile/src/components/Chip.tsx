import { StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "../theme/tokens";

export function Chip({ label }: { label: string }) {
  return (
    <View style={styles.chip}>
      <Text style={styles.text}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { paddingVertical: 4, paddingHorizontal: 9, borderRadius: 4, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line },
  text: { fontFamily: fonts.mono, fontSize: 10.5, color: colors.dim, letterSpacing: 0.6, textTransform: "uppercase" },
});
