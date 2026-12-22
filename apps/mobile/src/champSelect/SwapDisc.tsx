import { StyleSheet, View } from "react-native";
import { usePalette } from "../theme/mode";
import { colors } from "../theme/tokens";
import { ClientIcon } from "./ClientIcon";
import { SWAP_ICON } from "./clientIcons";
import type { SwapDiscModel } from "./derive";
import { swapDeadline } from "./swapDeadline";
import { SwapRing } from "./SwapRing";

type Props = SwapDiscModel & { size: number };

const RING_GAP = 3;

export function SwapDisc({ state, swap, size }: Props) {
  const palette = usePalette();
  const fill = state === "received" ? palette.accent : palette.panel;
  const border = state === "received" ? palette.accent : state === "open" ? palette.lineHi : palette.line;
  const tint = state === "received" ? palette.accentText : state === "open" ? colors.text : palette.dim;
  return (
    <View style={[styles.disc, { width: size, height: size, borderRadius: size / 2, backgroundColor: fill, borderColor: border }]}>
      <ClientIcon uri={SWAP_ICON} size={size * 0.66} color={tint} />
      {state === "sent" ? (
        <View style={styles.ring}>
          <SwapRing endAt={swapDeadline(swap)} size={size + RING_GAP * 2} color={palette.accent} />
        </View>
      ) : null}
    </View>
  );
}

// the ring sits outside the 1px border
const styles = StyleSheet.create({
  disc: { borderWidth: 1, alignItems: "center", justifyContent: "center" },
  ring: { position: "absolute", left: -(RING_GAP + 1), top: -(RING_GAP + 1) },
});
