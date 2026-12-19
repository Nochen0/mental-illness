import { Alert, Modal, Pressable, StyleSheet, View } from "react-native";
import { session } from "../app/services";
import { useSessionSelector } from "../hooks/useSessionSelector";
import { colors, fonts, radius } from "../theme/tokens";
import { AppText } from "./AppText";
import { Button } from "./Button";

const addressOf = (url: string) => url.replace(/^wss?:\/\//, "").replace(/\/+$/, "");

// The PC's own name when the agent told us, otherwise its address.
export const pcLabel = (pc: { url: string; name: string | null } | undefined): string => (pc ? (pc.name ?? addressOf(pc.url)) : "");

const confirmRemove = (id: string, host: string) =>
  Alert.alert(`Remove ${host}?`, "You will need to scan a new code to connect to it again.", [
    { text: "Cancel", style: "cancel" },
    { text: "Remove", style: "destructive", onPress: () => void session.remove(id) },
  ]);

type Props = { visible: boolean; onClose: () => void };

// The PCs this phone is paired with: tap one to switch to it, remove one, or add another.
export function PcSheet({ visible, onClose }: Props) {
  const pcs = useSessionSelector((s) => s.pcs);
  const activeId = useSessionSelector((s) => s.activeId);
  const kind = useSessionSelector((s) => s.status.kind);

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.dismiss} onPress={onClose} />
        <View style={styles.sheet}>
          <AppText variant="heading">Your PCs</AppText>
          {pcs.map((pc) => {
            const active = pc.id === activeId;
            const host = pcLabel(pc);
            return (
              <View key={pc.id} style={[styles.row, active && styles.rowActive]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Switch to ${host}`}
                  style={styles.main}
                  onPress={() => {
                    onClose();
                    void session.switchTo(pc.id);
                  }}
                >
                  <View style={[styles.dot, { backgroundColor: active ? (kind === "connected" ? colors.good : colors.warn) : colors.line }]} />
                  <View style={styles.text}>
                    <AppText variant="mono" style={styles.host} numberOfLines={1}>{host}</AppText>
                    {pc.name ? <AppText variant="dim" style={styles.sub} numberOfLines={1}>{addressOf(pc.url)}</AppText> : null}
                    {active ? <AppText variant="dim" style={styles.sub}>{kind === "connected" ? "Connected" : kind === "rejected" ? "Not recognised" : "Connecting…"}</AppText> : null}
                  </View>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${host}`} hitSlop={8} onPress={() => confirmRemove(pc.id, host)}>
                  <AppText variant="dim" style={styles.remove}>Remove</AppText>
                </Pressable>
              </View>
            );
          })}
          <Button
            label="Add another PC"
            variant="ghost"
            onPress={() => {
              onClose();
              session.startAdding();
            }}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.6)" },
  dismiss: { flex: 1 },
  sheet: { backgroundColor: colors.panel, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 18, paddingBottom: 26, gap: 10, borderWidth: 1, borderColor: colors.line },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingRight: 14, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.line, borderRadius: radius.r },
  rowActive: { borderColor: colors.lineHi },
  main: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, padding: 14 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { flex: 1, gap: 2 },
  host: { color: colors.text, fontFamily: fonts.mono, fontSize: 13 },
  sub: { fontSize: 12 },
  remove: { fontSize: 12.5, textDecorationLine: "underline" },
});
