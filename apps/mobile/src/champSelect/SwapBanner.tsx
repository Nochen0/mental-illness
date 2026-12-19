import { StyleSheet, Text, View } from "react-native";
import type { SupportedChampSelect } from "@mental-illness/protocol";
import { Button } from "../components/Button";
import { useSwap } from "../hooks/useSwap";
import { colors, fonts, radius } from "../theme/tokens";
import { findPlayer, incomingSwap, playerLabel, swapNoun } from "./derive";

export function SwapBanner({ cs }: { cs: SupportedChampSelect }) {
  const { busy, error, send } = useSwap();
  const offer = incomingSwap(cs);
  if (!offer) return null;
  const from = findPlayer(cs, offer.swap.cellId);
  const index = cs.myTeam.findIndex((p) => p.cellId === offer.swap.cellId);
  const label = from ? playerLabel(from, Math.max(0, index), true) : "A teammate";

  return (
    <View style={styles.root}>
      <Text style={styles.text} numberOfLines={2}>
        {error ?? `${label} wants to swap ${swapNoun(offer.kind)}`}
      </Text>
      <View style={styles.buttons}>
        <Button label="Decline" variant="ghost" disabled={busy} onPress={() => void send(offer.kind, "decline", offer.swap.id)} style={styles.button} />
        <Button label="Accept" disabled={busy} onPress={() => void send(offer.kind, "accept", offer.swap.id)} style={styles.button} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 14, marginTop: 6, padding: 10, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.warn, borderRadius: radius.r },
  text: { flex: 1, fontFamily: fonts.semibold, fontSize: 13, color: colors.text },
  buttons: { flexDirection: "row", gap: 6 },
  button: { paddingVertical: 9, paddingHorizontal: 12 },
});
