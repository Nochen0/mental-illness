import { Alert, Pressable, StyleSheet, View } from "react-native";
import { session } from "../app/services";
import { usePcReachability } from "../hooks/usePcReachability";
import { useSessionSelector } from "../hooks/useSessionSelector";
import { colors, fonts, radius } from "../theme/tokens";
import { AppVersion } from "./AppVersion";
import { AppText } from "./AppText";
import { Button } from "./Button";
import { Sheet } from "./Sheet";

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
  const reachable = usePcReachability(pcs, activeId, visible);

  return (
    <Sheet visible={visible} onClose={onClose}>
      <AppText variant="heading">Your PCs</AppText>
      {pcs.map((pc) => {
        const active = pc.id === activeId;
        const host = pcLabel(pc);
        // The active PC's reachability is known from the connection itself; the others are probed.
        const online: boolean | undefined = active ? (kind === "connected" ? true : kind === "offline" ? false : undefined) : reachable[pc.id];
        const word = online === undefined ? "Checking…" : online ? "Online" : "Offline";
        const detail = [pc.name ? addressOf(pc.url) : null, word].filter(Boolean).join(" · ");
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
              <View style={[styles.dot, { backgroundColor: online === undefined ? colors.line : online ? colors.good : colors.dim }]} />
              <View style={styles.text}>
                <AppText variant="mono" style={styles.host} numberOfLines={1}>{host}</AppText>
                <AppText variant="dim" style={styles.sub} numberOfLines={1}>{kind === "rejected" && active ? "Phone not recognised" : detail}</AppText>
              </View>
              {active && kind === "connected" ? (
                <View style={styles.pill}>
                  <AppText variant="mono" style={styles.pillText}>CONNECTED</AppText>
                </View>
              ) : null}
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
      <AppVersion />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingRight: 14, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.line, borderRadius: radius.r },
  rowActive: { borderColor: colors.accent },
  pill: { backgroundColor: colors.accent, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  pillText: { color: colors.accentText, fontFamily: fonts.monoBold, fontSize: 9.5, letterSpacing: 0.8 },
  main: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, padding: 14 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { flex: 1, gap: 2 },
  host: { color: colors.text, fontFamily: fonts.mono, fontSize: 13 },
  sub: { fontSize: 12 },
  remove: { fontSize: 12.5, textDecorationLine: "underline" },
});
