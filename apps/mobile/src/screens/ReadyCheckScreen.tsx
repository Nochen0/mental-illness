import { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { AnimatedCheck } from "../components/AnimatedCheck";
import { AppText } from "../components/AppText";
import { HoldToDecline } from "../components/HoldToDecline";
import { Ring } from "../components/Ring";
import { READY_CHECK_SECONDS, readyCheckLeft } from "../champSelect/derive";
import { useAccept } from "../hooks/useAccept";
import { useSessionSelector } from "../hooks/useSessionSelector";
import { colors, fonts } from "../theme/tokens";

const SIZE = 190;

// counted on the same agent-reported timer as the ring, never the phone's clock
const autoAcceptLabel = (at: number, elapsed: number): string => {
  const wait = Math.ceil(at - elapsed);
  return wait > 0 ? `Auto-accepting in ${wait}s` : "Auto-accepting…";
};

export function ReadyCheckScreen() {
  const elapsed = useSessionSelector((s) => s.state.readyCheck?.secondsElapsed ?? 0);
  const canAccept = useSessionSelector((s) => s.state.readyCheck?.canAccept ?? false);
  const response = useSessionSelector((s) => s.state.readyCheck?.playerResponse);
  const autoAcceptAt = useSessionSelector((s) => s.state.autoAcceptAt);
  const { accept, decline, pending, error } = useAccept();
  const accepted = response === "accepted";
  const declined = response === "declined";
  const answered = accepted || declined;
  const left = readyCheckLeft(elapsed);
  const locked = !canAccept || pending;

  // declining shrinks the circle to a dot
  const shrink = useRef(new Animated.Value(declined ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(shrink, { toValue: declined ? 1 : 0, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [declined, shrink]);
  const scale = shrink.interpolate({ inputRange: [0, 1], outputRange: [1, 0.55] });

  return (
    <View style={styles.root}>
      <View style={styles.middle}>
        <AppText variant="title" style={declined ? styles.declinedTitle : undefined}>{declined ? "You declined" : "Match found"}</AppText>
        <View style={styles.ringBox}>
          <View style={styles.ring}>
            <Ring size={SIZE} stroke={5} progress={declined ? 0 : accepted ? 1 : left / READY_CHECK_SECONDS} />
          </View>
          <Animated.View style={{ transform: [{ scale }] }}>
            <Pressable accessibilityRole="button" disabled={locked} onPress={() => void accept()} style={({ pressed }) => [styles.accept, answered && styles.answered, accepted && styles.acceptedRing, pressed && styles.pressed]}>
              {accepted ? <AnimatedCheck /> : declined ? null : <Text style={styles.acceptText}>Accept</Text>}
            </Pressable>
          </Animated.View>
        </View>
        <AppText variant="dim">{declined ? "Back to the lobby" : accepted ? "Waiting for the others" : `${left} seconds left`}</AppText>
        {autoAcceptAt !== null && !answered ? <AppText variant="label">{autoAcceptLabel(autoAcceptAt, elapsed)}</AppText> : null}
      </View>
      <View style={[styles.footer, answered && styles.hidden]}>
        {error ? <AppText variant="dim" style={styles.error}>{error}</AppText> : null}
        <HoldToDecline disabled={locked || answered} busy={pending} onDecline={() => void decline()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  middle: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16 },
  declinedTitle: { color: colors.errorText },
  ringBox: { width: SIZE, height: SIZE, alignItems: "center", justifyContent: "center" },
  ring: { position: "absolute", left: 0, top: 0 },
  accept: { width: 140, height: 140, borderRadius: 70, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  answered: { backgroundColor: colors.panel2 },
  acceptedRing: { borderWidth: 1.5, borderColor: colors.accent },
  pressed: { opacity: 0.85 },
  acceptText: { fontFamily: fonts.black, fontSize: 22, color: colors.accentText },
  footer: { gap: 10, paddingBottom: 22, paddingHorizontal: 20 },
  hidden: { opacity: 0 },
  error: { color: colors.errorText, fontSize: 13, textAlign: "center" },
});
