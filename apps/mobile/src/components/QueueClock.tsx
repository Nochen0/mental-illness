import { StyleSheet, Text } from "react-native";
import { formatClock } from "../champSelect/derive";
import { useElapsed } from "../hooks/useElapsed";
import { useSessionSelector } from "../hooks/useSessionSelector";
import { colors, fonts } from "../theme/tokens";

// Owns the ticking state, so only this text rerenders every second.
export function QueueClock() {
  const queueStartedAt = useSessionSelector((s) => s.queueStartedAt);
  const elapsed = useElapsed(queueStartedAt);
  return <Text style={styles.clock}>{formatClock(elapsed)}</Text>;
}

const styles = StyleSheet.create({
  clock: { fontFamily: fonts.monoBold, fontSize: 46, letterSpacing: -1, color: colors.text, fontVariant: ["tabular-nums"], marginVertical: 6 },
});
