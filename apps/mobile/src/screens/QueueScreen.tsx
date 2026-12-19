import { StyleSheet, View } from "react-native";
import { AppText } from "../components/AppText";
import { Button } from "../components/Button";
import { Chip } from "../components/Chip";
import { QueueClock } from "../components/QueueClock";
import { Radar } from "../components/Radar";
import { lobbyTitle, queueName } from "../champSelect/derive";
import { useQueueCommand } from "../hooks/useQueueCommand";
import { useSessionSelector } from "../hooks/useSessionSelector";
import { colors } from "../theme/tokens";

export function QueueScreen() {
  const queueId = useSessionSelector((s) => s.state.queueId);
  const lobby = useSessionSelector((s) => s.state.lobby);
  const { run, pending, error } = useQueueCommand("cancelQueue");
  const subtitle = lobby ? lobbyTitle(lobby) : queueId === null ? "Searching for a match" : queueName(queueId);
  return (
    <View style={styles.root}>
      <View style={styles.middle}>
        <Radar />
        <AppText variant="title">In queue</AppText>
        <AppText variant="dim">{subtitle}</AppText>
        <QueueClock />
        {lobby ? <Chip label={`${lobby.members.length}/${lobby.maxMembers} players`} /> : null}
      </View>
      <View style={styles.footer}>
        {error ? <AppText variant="dim" style={styles.error}>{error}</AppText> : null}
        <Button label={pending ? "Cancelling…" : "Cancel"} variant="ghost" disabled={pending} onPress={() => void run()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  middle: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 20 },
  footer: { gap: 10, paddingBottom: 22, paddingHorizontal: 20 },
  error: { color: colors.errorText, fontSize: 13, textAlign: "center" },
});
