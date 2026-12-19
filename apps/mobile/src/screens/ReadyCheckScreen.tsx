import { StyleSheet, Text, View } from "react-native";
import { Pressable } from "react-native";
import { AppText } from "../components/AppText";
import { Ring } from "../components/Ring";
import { READY_CHECK_SECONDS, readyCheckLeft } from "../champSelect/derive";
import { useAccept } from "../hooks/useAccept";
import { useSessionSelector } from "../hooks/useSessionSelector";
import { colors, fonts } from "../theme/tokens";

const SIZE = 190;

export function ReadyCheckScreen() {
  const elapsed = useSessionSelector((s) => s.state.readyCheck?.secondsElapsed ?? 0);
  const canAccept = useSessionSelector((s) => s.state.readyCheck?.canAccept ?? false);
  const { accept, decline, pending, error } = useAccept();
  const left = readyCheckLeft(elapsed);
  return (
    <View style={styles.root}>
      <AppText variant="title">Match found</AppText>
      <View style={styles.ringBox}>
        <View style={styles.ring}>
          <Ring size={SIZE} stroke={5} progress={left / READY_CHECK_SECONDS} />
        </View>
        <Pressable accessibilityRole="button" disabled={!canAccept || pending} onPress={() => void accept()} style={({ pressed }) => [styles.accept, (!canAccept || pending) && styles.acceptOff, pressed && styles.pressed]}>
          <Text style={styles.acceptText}>Accept</Text>
        </Pressable>
      </View>
      <AppText variant="dim">{left} seconds left</AppText>
      <Pressable accessibilityRole="button" disabled={!canAccept || pending} onPress={() => void decline()} style={({ pressed }) => [styles.decline, (!canAccept || pending) && styles.declineOff, pressed && styles.pressed]}>
        <Text style={styles.declineText}>Decline</Text>
      </Pressable>
      {error ? <AppText variant="dim" style={styles.error}>{error}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16 },
  ringBox: { width: SIZE, height: SIZE, alignItems: "center", justifyContent: "center" },
  ring: { position: "absolute", left: 0, top: 0 },
  accept: { width: 140, height: 140, borderRadius: 70, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  acceptOff: { backgroundColor: colors.panel2 },
  pressed: { opacity: 0.85 },
  acceptText: { fontFamily: fonts.black, fontSize: 22, color: colors.accentText },
  decline: { paddingHorizontal: 24, paddingVertical: 10 },
  declineOff: { opacity: 0.4 },
  declineText: { fontFamily: fonts.black, fontSize: 15, color: colors.errorText },
  error: { color: colors.errorText, fontSize: 13 },
});
