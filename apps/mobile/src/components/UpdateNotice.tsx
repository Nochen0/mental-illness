import { Pressable, StyleSheet, Text, View } from "react-native";
import { useUpdateStore } from "../update/updateStore";
import { useUpdateHeld } from "../update/useUpdateHeld";
import { colors, fonts, radius } from "../theme/tokens";

export function UpdateNotice() {
  const version = useUpdateStore((s) => (s.dismissed ? s.release?.version : undefined));
  const reopen = useUpdateStore((s) => s.reopen);
  const held = useUpdateHeld();
  if (!version || held) return null;
  return (
    <View style={styles.root}>
      <Text style={styles.text}>{`Version ${version} available`}</Text>
      <Pressable accessibilityRole="button" hitSlop={10} onPress={reopen}>
        <Text style={[styles.text, styles.link]}>Release notes</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, marginHorizontal: 14, marginTop: 4, paddingVertical: 7, paddingHorizontal: 10, backgroundColor: colors.errorBg, borderLeftWidth: 2, borderLeftColor: colors.accent, borderRadius: 4 },
  text: { fontFamily: fonts.mono, fontSize: 11, color: colors.errorText },
  link: { textDecorationLine: "underline" },
});
