import { Pressable, StyleSheet, Text, View } from "react-native";
import type { SupportedChampSelect } from "@mental-illness/protocol";
import { useSwap } from "../hooks/useSwap";
import { usePalette } from "../theme/mode";
import { colors, fonts, radius } from "../theme/tokens";
import { ClientIcon } from "./ClientIcon";
import { CHECK_ICON, CLOSE_ICON } from "./clientIcons";
import { findPlayer, incomingSwap, playerLabel, swapNoun } from "./derive";
import { SwapBar } from "./SwapBar";
import { swapDeadline } from "./swapDeadline";
import { SwapDisc } from "./SwapDisc";
import { SwapPair } from "./SwapPair";
import { SwapSeconds } from "./SwapSeconds";

export function SwapBanner({ cs }: { cs: SupportedChampSelect }) {
  const palette = usePalette();
  const { busy, error, send } = useSwap();
  const offer = incomingSwap(cs);
  if (!offer) return null;
  const from = findPlayer(cs, offer.swap.cellId);
  const index = cs.myTeam.findIndex((p) => p.cellId === offer.swap.cellId);
  const label = from ? playerLabel(from, Math.max(0, index), true) : "A teammate";
  const endAt = swapDeadline(offer.swap);

  return (
    <View style={[styles.root, { backgroundColor: palette.panel, borderColor: palette.accent }]}>
      <SwapDisc state="received" swap={offer.swap} size={28} />
      <View style={styles.message}>
        <Text style={styles.text} numberOfLines={2}>
          {error ?? `${label} wants to swap ${swapNoun(offer.kind)}`}
        </Text>
        <SwapPair cs={cs} kind={offer.kind} cellId={offer.swap.cellId} />
      </View>
      <SwapSeconds endAt={endAt} color={palette.accent} />
      <Pressable accessibilityRole="button" accessibilityLabel="Decline" disabled={busy} onPress={() => void send(offer.kind, "decline", offer.swap.id)} style={[styles.button, { borderColor: palette.lineHi }]}>
        <ClientIcon uri={CLOSE_ICON} size={16} color={colors.text} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Accept" disabled={busy} onPress={() => void send(offer.kind, "accept", offer.swap.id)} style={[styles.button, { borderColor: palette.accent, backgroundColor: palette.accent }]}>
        <ClientIcon uri={CHECK_ICON} size={18} color={palette.accentText} />
      </Pressable>
      <SwapBar endAt={endAt} color={palette.accent} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: "row", alignItems: "center", gap: 10, overflow: "hidden", marginHorizontal: 14, marginTop: 6, paddingHorizontal: 10, paddingTop: 8, paddingBottom: 10, borderWidth: 1, borderRadius: radius.r },
  message: { flex: 1, gap: 4 },
  text: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text },
  button: { width: 40, height: 40, borderRadius: radius.r, borderWidth: 1, alignItems: "center", justifyContent: "center" },
});
