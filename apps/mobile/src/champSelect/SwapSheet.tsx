import { Pressable, StyleSheet, Text } from "react-native";
import type { SupportedChampSelect } from "@mental-illness/protocol";
import { Sheet } from "../components/Sheet";
import { usePalette } from "../theme/mode";
import { colors, fonts } from "../theme/tokens";
import { ClientIcon } from "./ClientIcon";
import { CLOSE_ICON } from "./clientIcons";
import type { SwapOffer } from "./derive";
import { SwapOptionRow } from "./SwapOptionRow";

type Props = { cs: SupportedChampSelect; offers: readonly SwapOffer[]; label: string; busy: boolean; error: string | null; onPress: (offer: SwapOffer) => void; onClose: () => void };

export function SwapSheet({ cs, offers, label, busy, error, onPress, onClose }: Props) {
  const palette = usePalette();
  return (
    <Sheet visible onClose={onClose} style={{ backgroundColor: palette.panel, borderColor: palette.lineHi }}>
      <Text style={styles.title}>Swap with {label}</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {offers.map((offer) => (
        <SwapOptionRow key={offer.kind} cs={cs} offer={offer} busy={busy} onPress={onPress} />
      ))}
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={[styles.close, { borderColor: palette.lineHi }]}>
        <ClientIcon uri={CLOSE_ICON} size={14} color={colors.text} />
      </Pressable>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  title: { textAlign: "center", fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  error: { fontFamily: fonts.medium, fontSize: 12, color: colors.errorText },
  close: { alignSelf: "center", width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: "center", justifyContent: "center" },
});
