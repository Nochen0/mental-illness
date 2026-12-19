import { Pressable, StyleSheet, Text, View } from "react-native";
import { AnimatedCheck } from "../components/AnimatedCheck";
import { AppText } from "../components/AppText";
import { ReadyCountdown } from "../components/ReadyCountdown";
import { TicketCard, type TicketTone } from "../components/TicketCard";
import { queueName } from "../champSelect/derive";
import { useAccept } from "../hooks/useAccept";
import { useSessionSelector } from "../hooks/useSessionSelector";
import { colors, fonts, radius } from "../theme/tokens";

const LABELS: Record<TicketTone, string> = { pending: "Match found", accepted: "Accepted", declined: "Declined" };
const NOTES: Record<TicketTone, string | null> = { pending: null, accepted: "Waiting for the others", declined: "Back to the lobby" };

export function ReadyCheckScreen() {
  const response = useSessionSelector((s) => s.state.readyCheck?.playerResponse);
  const canAccept = useSessionSelector((s) => s.state.readyCheck?.canAccept ?? false);
  const queueId = useSessionSelector((s) => s.state.queueId);
  const { accept, decline, pending, error } = useAccept();
  const tone: TicketTone = response === "accepted" ? "accepted" : response === "declined" ? "declined" : "pending";
  const locked = !canAccept || pending;
  const stub = (
    <>
      {tone === "pending" ? <ReadyCountdown /> : <View style={styles.numberSpace} />}
      <Pressable accessibilityRole="button" disabled={locked} onPress={() => void accept()} style={({ pressed }) => [styles.accept, tone !== "pending" && styles.answered, pressed && styles.pressed]}>
        {tone === "accepted" ? <AnimatedCheck /> : <Text style={[styles.acceptText, tone === "declined" && styles.acceptTextOff]}>Accept</Text>}
      </Pressable>
    </>
  );
  return (
    <View style={styles.root}>
      <TicketCard label={LABELS[tone]} title={tone === "declined" ? "You left" : queueName(queueId)} tone={tone} stub={stub} />
      {NOTES[tone] ? <AppText variant="mono" style={styles.note}>{NOTES[tone]}</AppText> : null}
      <Pressable accessibilityRole="button" disabled={locked || tone !== "pending"} onPress={() => void decline()} style={[styles.decline, tone !== "pending" && styles.hidden]}>
        <Text style={styles.declineText}>Decline</Text>
      </Pressable>
      {error ? <AppText variant="dim" style={styles.error}>{error}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, paddingHorizontal: 24 },
  numberSpace: { width: 78 },
  accept: { flex: 1, height: 52, borderRadius: radius.r, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  answered: { backgroundColor: colors.panel2, borderWidth: 1.5, borderColor: colors.accent },
  pressed: { opacity: 0.85 },
  acceptText: { fontFamily: fonts.black, fontSize: 16, letterSpacing: 0.3, color: colors.accentText },
  acceptTextOff: { color: colors.dim },
  note: { textTransform: "uppercase", letterSpacing: 1.2 },
  decline: { paddingHorizontal: 24, paddingVertical: 12 },
  hidden: { opacity: 0 },
  declineText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.dim },
  error: { color: colors.errorText, fontSize: 13, textAlign: "center" },
});
