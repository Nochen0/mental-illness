import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import Svg, { Line } from "react-native-svg";
import { colors, fonts } from "../theme/tokens";
import { AppText } from "./AppText";

export type TicketTone = "pending" | "accepted" | "declined";

const TONE_INDEX: Record<TicketTone, number> = { pending: 0, accepted: 1, declined: 2 };
const BORDERS = [colors.lineHi, colors.accent, colors.line];
const NOTCH = 22;

type Props = { label: string; title: string; tone: TicketTone; stub: ReactNode };

// A ticket: the queue on top, a perforation, and a stub for the countdown and the answer.
// Accepting turns the outline red; declining tears the stub off and greys the rest.
export function TicketCard({ label, title, tone, stub }: Props) {
  const border = useRef(new Animated.Value(TONE_INDEX[tone])).current;
  const drop = useRef(new Animated.Value(tone === "declined" ? 1 : 0)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(border, { toValue: TONE_INDEX[tone], duration: 400, easing: Easing.out(Easing.quad), useNativeDriver: false }),
      Animated.timing(drop, { toValue: tone === "declined" ? 1 : 0, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, [tone, border, drop]);

  const borderColor = border.interpolate({ inputRange: [0, 1, 2], outputRange: BORDERS });
  const card = { opacity: drop.interpolate({ inputRange: [0, 1], outputRange: [1, 0.5] }), transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [0, 8] }) }] };
  const stubStyle = {
    opacity: drop.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 0.4, 0] }),
    transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [0, 70] }) }, { rotate: drop.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "5deg"] }) }],
  };

  return (
    <Animated.View style={card}>
      <Animated.View style={[styles.card, { borderColor }]}>
        <View style={styles.top}>
          <AppText variant="label" style={tone === "declined" ? styles.declined : undefined}>{label}</AppText>
          <AppText variant="title" style={tone === "declined" ? styles.declined : undefined}>{title}</AppText>
        </View>
        <View style={styles.perf}>
          <Svg height={2} width="100%" style={styles.dash}>
            <Line x1={0} y1={1} x2="100%" y2={1} stroke={colors.lineHi} strokeWidth={1.5} strokeDasharray="5 4" />
          </Svg>
          <Animated.View style={[styles.notch, styles.notchLeft, { borderColor }]} />
          <Animated.View style={[styles.notch, styles.notchRight, { borderColor }]} />
        </View>
        <Animated.View style={[styles.stub, stubStyle]}>{stub}</Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { width: "100%", backgroundColor: colors.panel, borderWidth: 1, borderRadius: 18 },
  top: { paddingHorizontal: 22, paddingVertical: 22, gap: 6 },
  declined: { color: colors.errorText },
  perf: { height: NOTCH, justifyContent: "center" },
  dash: { marginHorizontal: 16 },
  notch: { position: "absolute", top: 0, width: NOTCH, height: NOTCH, borderRadius: NOTCH / 2, borderWidth: 1, backgroundColor: colors.bg },
  notchLeft: { left: -NOTCH / 2 - 1 },
  notchRight: { right: -NOTCH / 2 - 1 },
  stub: { flexDirection: "row", alignItems: "center", gap: 16, paddingHorizontal: 22, paddingBottom: 20, paddingTop: 8 },
});
