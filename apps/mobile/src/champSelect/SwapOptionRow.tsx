import { Pressable, StyleSheet, Text, View } from "react-native";
import type { SupportedChampSelect } from "@mental-illness/protocol";
import { usePalette } from "../theme/mode";
import { colors, fonts, radius } from "../theme/tokens";
import type { SwapKind, SwapOffer } from "./derive";
import { swapDeadline } from "./swapDeadline";
import { SwapDisc } from "./SwapDisc";
import { SwapPair } from "./SwapPair";
import { SwapSeconds } from "./SwapSeconds";

type Props = { cs: SupportedChampSelect; offer: SwapOffer; busy: boolean; onPress: (offer: SwapOffer) => void };

const NAME: Record<SwapKind, string> = { pickOrder: "pick order", position: "position", trade: "champion" };

// Tapping requests an available swap and cancels one I already sent.
export function SwapOptionRow({ cs, offer, busy, onPress }: Props) {
  const palette = usePalette();
  const { kind, swap } = offer;
  const sent = swap.state === "sent";
  const blocked = swap.state === "busy";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${sent ? "Cancel" : "Request"} ${NAME[kind]} swap`}
      disabled={busy || blocked}
      onPress={() => onPress(offer)}
      style={[styles.root, { borderColor: palette.line, backgroundColor: palette.panel2 }, blocked && styles.blocked]}
    >
      <View style={styles.text}>
        <Text style={styles.title}>
          {sent ? "Requested" : "Swap"} {NAME[kind]}
        </Text>
        <SwapPair cs={cs} kind={kind} cellId={swap.cellId} />
      </View>
      {sent ? <SwapSeconds endAt={swapDeadline(swap)} color={palette.accent} /> : null}
      <SwapDisc state={sent ? "sent" : blocked ? "busy" : "open"} swap={swap} size={36} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 9, paddingHorizontal: 12, borderWidth: 1, borderRadius: radius.r },
  blocked: { opacity: 0.35 },
  text: { flex: 1, gap: 4 },
  title: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
});
