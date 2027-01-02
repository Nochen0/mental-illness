import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet } from "react-native";
import { useTurnFlash } from "../champSelect/turnFlashStore";
import { usePalette } from "../theme/mode";
import { reduceMotion } from "../theme/reduceMotion";

const HALF_MS = 450;

// The screen edge pulsing in the mode colour. It takes no touches and, moving only opacity, runs off the JS thread.
export function TurnFlash() {
  const on = useTurnFlash((s) => s.on);
  const { mode } = usePalette();
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on) return;
    if (reduceMotion()) {
      t.setValue(1);
      return;
    }
    t.setValue(0);
    const step = (toValue: number) => Animated.timing(t, { toValue, duration: HALF_MS, easing: Easing.inOut(Easing.sin), useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([step(1), step(0)]));
    loop.start();
    return () => loop.stop();
  }, [on, t]);
  return on ? <Animated.View pointerEvents="none" style={[styles.edge, { borderColor: mode, boxShadow: `inset 0 0 34px 8px ${mode}`, opacity: t }]} /> : null;
}

const styles = StyleSheet.create({ edge: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, borderWidth: 3, borderRadius: 28 } });
