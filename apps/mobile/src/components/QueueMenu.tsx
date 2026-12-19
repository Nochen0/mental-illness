import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { CREATABLE_QUEUES } from "@mental-illness/protocol";
import { colors, fonts, radius } from "../theme/tokens";

type Props = { current: number | null; onChoose: (queueId: number) => void; onClose: () => void };

// A sheet from the bottom with the modes a lobby can be made for.
export function QueueMenu({ current, onChoose, onClose }: Props) {
  return (
    <Modal transparent animationType="fade" statusBarTranslucent visible onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose}>
        <View style={styles.sheet} onStartShouldSetResponder={() => true}>
          <Text style={styles.title}>Game mode</Text>
          {CREATABLE_QUEUES.map((q) => (
            <Pressable key={q.queueId} accessibilityRole="button" onPress={() => onChoose(q.queueId)} style={[styles.row, q.queueId === current && styles.current]}>
              <Text style={[styles.name, q.queueId === current && styles.nameCurrent]}>{q.name}</Text>
            </Pressable>
          ))}
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  sheet: { margin: 10, padding: 10, gap: 6, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.lineHi, borderRadius: 12 },
  title: { fontFamily: fonts.monoBold, fontSize: 10, letterSpacing: 1.2, color: colors.dim, textTransform: "uppercase", marginBottom: 4, marginLeft: 4 },
  row: { paddingVertical: 14, paddingHorizontal: 14, borderRadius: radius.r, backgroundColor: colors.panel2, borderWidth: 1, borderColor: colors.line },
  current: { borderColor: colors.accent, borderWidth: 2 },
  name: { fontFamily: fonts.semibold, fontSize: 15, color: colors.dim },
  nameCurrent: { color: colors.text },
});
