import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Button } from "../components/Button";
import { colors, fonts } from "../theme/tokens";
import { swapNoun, type SwapOffer } from "./derive";

type Props = { offer: SwapOffer; label: string; busy: boolean; error: string | null; onConfirm: () => void; onClose: () => void };

// Opens for an available swap (ask) or one I already sent (cancel).
export function SwapConfirm({ offer, label, busy, error, onConfirm, onClose }: Props) {
  const sent = offer.swap.state === "sent";
  return (
    <Modal transparent animationType="fade" statusBarTranslucent visible onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose}>
        <View style={styles.card} onStartShouldSetResponder={() => true}>
          <Text style={styles.title}>{sent ? `Cancel your ${swapNoun(offer.kind)} swap with ${label}?` : `Swap ${swapNoun(offer.kind)} with ${label}?`}</Text>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.buttons}>
            <Button label="Back" variant="ghost" onPress={onClose} style={styles.button} />
            <Button label={sent ? "Cancel swap" : "Send request"} disabled={busy} onPress={onConfirm} style={styles.button} />
          </View>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center", padding: 24 },
  card: { width: "100%", maxWidth: 340, padding: 16, gap: 12, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.lineHi, borderRadius: 10 },
  title: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  error: { fontFamily: fonts.medium, fontSize: 12, color: colors.errorText },
  buttons: { flexDirection: "row", gap: 8 },
  button: { flex: 1, paddingVertical: 12 },
});
