import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet } from "react-native";
import { colors } from "../theme/tokens";

export const RADAR_SIZE = 210;

export function Ripple({ delay }: { delay: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: 3200, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    const timer = setTimeout(() => loop.start(), delay);
    return () => {
      clearTimeout(timer);
      loop.stop();
    };
  }, [t, delay]);
  return (
    <Animated.View
      style={[styles.ring, { opacity: t.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.9, 0] }), transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] }) }] }]}
    />
  );
}

const styles = StyleSheet.create({
  ring: { position: "absolute", width: RADAR_SIZE, height: RADAR_SIZE, borderRadius: RADAR_SIZE / 2, borderWidth: 1.5, borderColor: colors.accent },
});
