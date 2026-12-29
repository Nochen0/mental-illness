import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { RoleIcon } from "../components/RoleIcon";
import { useSettledArt } from "../hooks/useSettledArt";
import { colors, fonts, radius, turnColors } from "../theme/tokens";
import { usePalette } from "../theme/mode";
import type { SwapDiscModel, TurnState } from "./derive";
import { PickingGlow } from "./PickingGlow";
import { SwapDisc } from "./SwapDisc";

type Props = { label: string; position: string; artUrl: string | null; isMe: boolean; ally: boolean; turn?: TurnState; swap?: SwapDiscModel | null; onPress?: () => void };

const DISC = 21;
// how far the swap disc hangs below the card
const DISC_DROP = 15;
const HEIGHT = 58;

// One pill per card, on the top edge: the turn when there is one, otherwise YOU on mine.
export function PlayerCard({ label, position, artUrl, isMe, ally, turn = null, swap = null, onPress }: Props) {
  const palette = usePalette();
  const turnColor = isMe ? turnColors.me : ally ? turnColors.ally : turnColors.enemy;
  const art = useSettledArt(artUrl);
  const pill =
    turn === "picking"
      ? { text: "PICKING", style: { backgroundColor: turnColor, color: "#010a13" } }
      : turn === "next"
        ? { text: "NEXT", style: { backgroundColor: palette.panel, borderColor: `${turnColor}99`, color: turnColor } }
        : isMe
          ? { text: "YOU", style: { backgroundColor: palette.accent, color: palette.accentText } }
          : null;
  return (
    <Pressable disabled={!onPress} onPress={onPress} style={styles.slot}>
      <View style={[styles.card, { borderColor: palette.line, backgroundColor: palette.panel2 }, isMe && [styles.me, { borderColor: palette.accent }], turn === "next" && { borderColor: `${turnColor}66` }, turn === "picking" && [styles.picking, { borderColor: turnColor }]]}>
        {art ? <Image key={art} source={{ uri: art }} style={styles.art} contentFit="cover" contentPosition="top" transition={200} /> : artUrl || ally ? null : <Text style={styles.placeholder}>?</Text>}
        <View style={styles.shade} />
        <View style={styles.role}>
          <RoleIcon position={position} size={18} />
        </View>
        <Text style={[styles.name, swap && styles.nameRaised, isMe && styles.nameMe]} numberOfLines={1}>
          {label}
        </Text>
      </View>
      {turn === "picking" ? <PickingGlow color={turnColor} height={HEIGHT} /> : null}
      {pill ? (
        <View style={styles.pillRow}>
          <Text style={[styles.pill, pill.style]}>{pill.text}</Text>
        </View>
      ) : null}
      {swap ? (
        <View style={styles.disc}>
          <SwapDisc {...swap} size={DISC} />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  slot: { flex: 1 },
  card: { height: HEIGHT, borderRadius: radius.r, borderWidth: 1, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  me: { borderWidth: 2 },
  picking: { borderWidth: 2 },
  art: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  shade: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.28)" },
  placeholder: { fontFamily: fonts.semibold, fontSize: 22, color: "rgba(255,255,255,0.2)" },
  role: { position: "absolute", left: 4, top: 6 },
  pillRow: { position: "absolute", left: 0, right: 0, top: -6, alignItems: "center" },
  pill: { paddingHorizontal: 5, borderRadius: 3, borderWidth: 1, borderColor: "transparent", overflow: "hidden", lineHeight: 11, fontFamily: fonts.monoBold, fontSize: 8, letterSpacing: 0.8 },
  name: { position: "absolute", left: 3, right: 3, bottom: 2, textAlign: "center", lineHeight: 13, includeFontPadding: false, fontFamily: fonts.semibold, fontSize: 10.5, color: "#a9a9b1", textShadowColor: "#000", textShadowRadius: 4 },
  // clears the swap disc
  nameRaised: { bottom: 6 },
  nameMe: { color: "#dcdce1", fontFamily: fonts.bold },
  disc: { position: "absolute", left: 0, right: 0, bottom: -DISC_DROP, alignItems: "center" },
});
