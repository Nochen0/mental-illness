import { StyleSheet, Text } from "react-native";
import { readyCheckLeft } from "../champSelect/derive";
import { useSessionSelector } from "../hooks/useSessionSelector";
import { colors, fonts } from "../theme/tokens";

// Reads the elapsed seconds itself, so only this number rerenders each second.
export function ReadyCountdown() {
  const elapsed = useSessionSelector((s) => s.state.readyCheck?.secondsElapsed ?? 0);
  return <Text style={styles.number}>{String(readyCheckLeft(elapsed)).padStart(2, "0")}</Text>;
}

const styles = StyleSheet.create({
  number: { width: 78, fontFamily: fonts.monoBold, fontSize: 50, letterSpacing: -2, color: colors.text, fontVariant: ["tabular-nums"] },
});
