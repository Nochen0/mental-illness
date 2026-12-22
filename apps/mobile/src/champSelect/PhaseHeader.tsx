import { memo } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { Player } from "@mental-illness/protocol";
import { AppText } from "../components/AppText";
import { CountdownRing } from "../components/CountdownRing";
import { fonts } from "../theme/tokens";
import { usePalette } from "../theme/mode";
import { isMyTurn, phaseLabel, type Focus } from "./derive";
import { PhaseLine } from "./PhaseLine";

type Props = { focus: Focus; msLeft: number; totalMs: number; acting: Player[]; nextLine: string | null };

// The focus object and the acting list are rebuilt on every session update, so compare what the header shows instead of identities.
const sameProps = (a: Props, b: Props): boolean =>
  a.msLeft === b.msLeft &&
  a.totalMs === b.totalMs &&
  a.nextLine === b.nextLine &&
  a.focus.kind === b.focus.kind &&
  (a.focus.kind !== "other" || (b.focus.kind === "other" && a.focus.label === b.focus.label)) &&
  a.acting.length === b.acting.length &&
  a.acting.every((p, i) => p.cellId === b.acting[i]!.cellId && p.championId === b.acting[i]!.championId && p.position === b.acting[i]!.position);

export const PhaseHeader = memo(function PhaseHeader({ focus, msLeft, totalMs, acting, nextLine }: Props) {
  const palette = usePalette();
  return (
    <View style={styles.root}>
      <CountdownRing msLeft={msLeft} totalMs={totalMs} color={palette.accent} />
      <View style={styles.text}>
        <AppText variant="label" style={{ color: palette.accent }}>{phaseLabel(focus)}</AppText>
        <PhaseLine focus={focus} acting={acting} />
        {nextLine ? (
          <Text style={[styles.next, { color: palette.dim }]} numberOfLines={1}>
            {nextLine}
          </Text>
        ) : null}
      </View>
      {isMyTurn(focus) ? (
        <View style={[styles.turn, { backgroundColor: palette.accent }]}>
          <Text style={[styles.turnText, { color: palette.accentText }]}>YOUR{"\n"}TURN</Text>
        </View>
      ) : null}
    </View>
  );
}, sameProps);

const styles = StyleSheet.create({
  root: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 2, minHeight: 70 },
  text: { flex: 1, minWidth: 0 },
  next: { fontFamily: fonts.semibold, fontSize: 11.5 },
  turn: { alignSelf: "stretch", justifyContent: "center", paddingHorizontal: 10, borderRadius: 3 },
  turnText: { fontFamily: fonts.black, fontSize: 10.5, letterSpacing: 1.2, textAlign: "center", lineHeight: 12 },
});
