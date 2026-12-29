import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { reduceMotion } from "../theme/reduceMotion";
import { colors } from "../theme/tokens";

const CYCLE_MS = 1200;
const DIM = 0.3;
// where in the cycle each dot peaks
const PEAKS = [0.25, 0.4, 0.55] as const;
const RISE = 0.2;

export function PendingDots() {
  const [progress] = useState(() => new Animated.Value(0));
  const still = reduceMotion();
  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(Animated.timing(progress, { toValue: 1, duration: CYCLE_MS, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [progress, still]);
  return (
    <View style={styles.root}>
      {PEAKS.map((peak) => (
        <Animated.View key={peak} style={[styles.dot, { opacity: still ? 1 : progress.interpolate({ inputRange: [0, peak - RISE, peak, peak + RISE, 1], outputRange: [DIM, DIM, 1, DIM, DIM] }) }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.text },
});
