import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet } from "react-native";
import { radius } from "../theme/tokens";

const HALF_MS = 1200;

// A slow, soft glow around a card whose player is picking. Only opacity moves, so it runs off the JS thread.
export function PickingGlow({ color, height }: { color: string; height: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const step = (toValue: number) => Animated.timing(t, { toValue, duration: HALF_MS, easing: Easing.inOut(Easing.sin), useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([step(1), step(0)]));
    loop.start();
    return () => loop.stop();
  }, [t]);
  return <Animated.View pointerEvents="none" style={[styles.glow, { height, boxShadow: `0 0 9px 2px ${color}80`, opacity: t.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }) }]} />;
}

const styles = StyleSheet.create({ glow: { position: "absolute", left: 0, right: 0, top: 0, borderRadius: radius.r } });
