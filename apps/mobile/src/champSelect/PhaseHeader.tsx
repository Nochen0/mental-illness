import { StyleSheet, Text, View } from "react-native";
import type { Player } from "@mental-illness/protocol";
import { AppText } from "../components/AppText";
import { CountdownRing } from "../components/CountdownRing";
import { colors, fonts } from "../theme/tokens";
import { isMyTurn, phaseLabel, type Focus } from "./derive";
import { PhaseLine } from "./PhaseLine";

type Props = { focus: Focus; msLeft: number; totalMs: number; acting: Player[] };

export function PhaseHeader({ focus, msLeft, totalMs, acting }: Props) {
  return (
    <View style={styles.root}>
      <CountdownRing msLeft={msLeft} totalMs={totalMs} />
      <View style={styles.text}>
        <AppText variant="label">{phaseLabel(focus)}</AppText>
        <PhaseLine focus={focus} acting={acting} />
      </View>
      {isMyTurn(focus) ? (
        <View style={styles.turn}>
          <Text style={styles.turnText}>YOUR{"\n"}TURN</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 2, minHeight: 70 },
  text: { flex: 1, minWidth: 0 },
  turn: { alignSelf: "stretch", justifyContent: "center", paddingHorizontal: 10, backgroundColor: colors.accent, borderRadius: 3 },
  turnText: { fontFamily: fonts.black, fontSize: 10.5, color: colors.accentText, letterSpacing: 1.2, textAlign: "center", lineHeight: 12 },
});
