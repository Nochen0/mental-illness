import { StyleSheet, Text, View } from "react-native";
import type { Player } from "@mental-illness/protocol";
import { AppText } from "../components/AppText";
import { CountdownRing } from "../components/CountdownRing";
import { fonts } from "../theme/tokens";
import { usePalette } from "../theme/mode";
import { isMyTurn, phaseLabel, type Focus } from "./derive";
import { PhaseLine } from "./PhaseLine";

type Props = { focus: Focus; msLeft: number; totalMs: number; acting: Player[] };

export function PhaseHeader({ focus, msLeft, totalMs, acting }: Props) {
  const palette = usePalette();
  return (
    <View style={styles.root}>
      <CountdownRing msLeft={msLeft} totalMs={totalMs} color={palette.accent} />
      <View style={styles.text}>
        <AppText variant="label" style={{ color: palette.accent }}>{phaseLabel(focus)}</AppText>
        <PhaseLine focus={focus} acting={acting} />
      </View>
      {isMyTurn(focus) ? (
        <View style={[styles.turn, { backgroundColor: palette.accent }]}>
          <Text style={[styles.turnText, { color: palette.accentText }]}>YOUR{"\n"}TURN</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 2, minHeight: 70 },
  text: { flex: 1, minWidth: 0 },
  turn: { alignSelf: "stretch", justifyContent: "center", paddingHorizontal: 10, borderRadius: 3 },
  turnText: { fontFamily: fonts.black, fontSize: 10.5, letterSpacing: 1.2, textAlign: "center", lineHeight: 12 },
});
