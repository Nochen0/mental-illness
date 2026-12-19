import { useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text } from "react-native";
import { colors, fonts, radius } from "../theme/tokens";

const HOLD_MS = 900;

type Props = { disabled: boolean; busy: boolean; onDecline: () => void };

// Hold the button while a red fill crosses it; letting go early empties it again, so a stray tap cannot decline.
export function HoldToDecline({ disabled, busy, onDecline }: Props) {
  const fill = useRef(new Animated.Value(0)).current;
  const [holding, setHolding] = useState(false);
  const start = () => {
    setHolding(true);
    Animated.timing(fill, { toValue: 1, duration: HOLD_MS, easing: Easing.linear, useNativeDriver: false }).start(({ finished }) => {
      if (finished) onDecline();
    });
  };
  const stop = () => {
    setHolding(false);
    fill.stopAnimation();
    Animated.timing(fill, { toValue: 0, duration: 200, useNativeDriver: false }).start();
  };
  const label = busy ? "Please wait…" : holding ? "Keep holding…" : "Hold to decline";
  return (
    <Pressable accessibilityRole="button" accessibilityHint="Press and hold to decline the match" disabled={disabled} onPressIn={start} onPressOut={stop} style={[styles.button, disabled && styles.disabled]}>
      <Animated.View pointerEvents="none" style={[styles.fill, { width: fill.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }]} />
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { paddingVertical: 15, borderRadius: radius.r, borderWidth: 1, borderColor: colors.lineHi, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  disabled: { borderColor: colors.line, opacity: 0.5 },
  fill: { position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: "rgba(229,56,59,0.35)" },
  text: { fontFamily: fonts.bold, fontSize: 15, color: colors.text, letterSpacing: 0.3 },
});
