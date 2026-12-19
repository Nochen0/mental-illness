import { StyleSheet, View } from "react-native";
import { AppText } from "../components/AppText";
import { Button } from "../components/Button";
import { Chip } from "../components/Chip";
import { formatClock, lobbyTitle, queueName } from "../champSelect/derive";
import { useElapsed } from "../hooks/useElapsed";
import { useQueueCommand } from "../hooks/useQueueCommand";
import { useSessionSelector } from "../hooks/useSessionSelector";
import { colors } from "../theme/tokens";

export function QueueScreen() {
  const queueId = useSessionSelector((s) => s.state.queueId);
  const lobby = useSessionSelector((s) => s.state.lobby);
  const queueStartedAt = useSessionSelector((s) => s.queueStartedAt);
  const elapsed = useElapsed(queueStartedAt);
  const { run, pending, error } = useQueueCommand("cancelQueue");
  const subtitle = lobby ? lobbyTitle(lobby) : queueId === null ? "Searching for a match" : queueName(queueId);
  return (
    <View style={styles.root}>
      <AppText variant="title">In queue</AppText>
      <AppText variant="dim">{subtitle}</AppText>
      <Chip label={`Time in queue ${formatClock(elapsed)}`} />
      <Button label={pending ? "Cancelling…" : "Cancel"} variant="ghost" disabled={pending} onPress={() => void run()} style={styles.cancel} />
      {error ? <AppText variant="dim" style={styles.error}>{error}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  cancel: { marginTop: 18, minWidth: 160 },
  error: { color: colors.errorText, fontSize: 13 },
});
