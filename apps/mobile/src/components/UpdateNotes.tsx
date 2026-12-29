import { parseNotes } from "@mental-illness/protocol";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { colors, fonts, radius } from "../theme/tokens";

export function UpdateNotes({ notes }: { notes: string }) {
  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.body}>
      <Text style={styles.title}>What’s new</Text>
      {parseNotes(notes).map((block, i) => (
        <View key={i} style={styles.line}>
          {block.kind === "bullet" ? <Text style={[styles.text, styles.bullet]}>•</Text> : null}
          <Text style={[styles.text, block.kind === "heading" && styles.heading]}>{block.text}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flexGrow: 0, flexShrink: 1, maxHeight: 290, backgroundColor: colors.panel2, borderWidth: 1, borderColor: colors.line, borderRadius: radius.r },
  body: { paddingVertical: 13, paddingHorizontal: 14, gap: 7 },
  title: { fontFamily: fonts.monoBold, fontSize: 10.5, color: colors.dim, letterSpacing: 1, textTransform: "uppercase", marginBottom: 2 },
  line: { flexDirection: "row", gap: 7 },
  text: { flexShrink: 1, fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 18, color: colors.text },
  bullet: { color: colors.accent },
  heading: { fontFamily: fonts.bold, color: colors.errorText },
});
