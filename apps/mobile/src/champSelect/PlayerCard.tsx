import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { RoleIcon } from "../components/RoleIcon";
import { useSettledArt } from "../hooks/useSettledArt";
import { colors, fonts, radius, sides } from "../theme/tokens";
import { usePalette } from "../theme/mode";
import type { SwapDiscModel, TurnState } from "./derive";
import { PickingGlow } from "./PickingGlow";
import { SwapDisc } from "./SwapDisc";

type Props = { label: string; position: string; artUrl: string | null; isMe: boolean; placeholder: string; ally: boolean; turn?: TurnState; swap?: SwapDiscModel | null; raised?: boolean; onPress?: () => void };

const DISC = 23;
// how far the swap disc hangs below the card
const DISC_DROP = 13;
const HEIGHT = 58;

// An ally's turn tag sits on the top edge. `raised` lifts the name clear of the swap disc (and its countdown ring) on the bottom edge.
export function PlayerCard({ label, position, artUrl, isMe, placeholder, ally, turn = null, swap = null, raised = false, onPress }: Props) {
  const palette = usePalette();
  const side = ally ? sides.ally : sides.enemy;
  const art = useSettledArt(artUrl);
  return (
    <Pressable disabled={!onPress} onPress={onPress} style={styles.slot}>
      <View style={[styles.card, { borderColor: palette.line, backgroundColor: palette.panel2 }, isMe && [styles.me, { borderColor: palette.accent }], turn === "next" && { borderColor: `${side}66` }, turn === "picking" && [styles.picking, { borderColor: side }]]}>
        {art ? <Image key={art} source={{ uri: art }} style={styles.art} contentFit="cover" contentPosition="top" transition={200} /> : artUrl ? null : <Text style={styles.placeholder}>{placeholder}</Text>}
        <View style={styles.shade} />
        <View style={styles.role}>
          <RoleIcon position={position} size={18} />
        </View>
        {isMe ? (
          <View style={[styles.you, { backgroundColor: palette.accent }]}>
            <Text style={[styles.youText, { color: palette.accentText }]}>YOU</Text>
          </View>
        ) : null}
        <Text style={[styles.name, raised && styles.nameRaised, isMe && styles.nameMe]} numberOfLines={1}>
          {label}
        </Text>
      </View>
      {turn === "picking" ? <PickingGlow color={side} height={HEIGHT} /> : null}
      {turn ? (
        <View style={[styles.tagRow, ally ? styles.tagAlly : styles.tagEnemy]}>
          <Text style={[styles.tag, turn === "picking" ? { backgroundColor: side, color: "#010a13" } : { backgroundColor: palette.panel, borderColor: palette.line, color: palette.dim }]}>{turn === "picking" ? "PICKING" : "NEXT"}</Text>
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
  you: { position: "absolute", right: 4, top: 8, paddingHorizontal: 3, paddingVertical: 1, borderRadius: 3 },
  youText: { fontFamily: fonts.monoBold, fontSize: 7, letterSpacing: 0.4 },
  tagRow: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  tagAlly: { top: -6 },
  tagEnemy: { top: HEIGHT - 4 },
  tag: { paddingHorizontal: 5, borderRadius: 3, borderWidth: 1, borderColor: "transparent", overflow: "hidden", lineHeight: 11, fontFamily: fonts.monoBold, fontSize: 8, letterSpacing: 0.8 },
  name: { position: "absolute", left: 3, right: 3, bottom: 5, textAlign: "center", fontFamily: fonts.semibold, fontSize: 10.5, color: "#a9a9b1", textShadowColor: "#000", textShadowRadius: 4 },
  nameRaised: { bottom: 14 },
  nameMe: { color: "#dcdce1", fontFamily: fonts.bold },
  disc: { position: "absolute", left: 0, right: 0, bottom: -DISC_DROP, alignItems: "center" },
});
