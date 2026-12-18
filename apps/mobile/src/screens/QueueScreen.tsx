import { StyleSheet, View } from "react-native";
import { AppText } from "../components/AppText";
import { Chip } from "../components/Chip";
import { formatClock, queueName } from "../champSelect/derive";
import { useElapsed } from "../hooks/useElapsed";
import { useSessionSelector } from "../hooks/useSessionSelector";

export function QueueScreen() {
  const queueId = useSessionSelector((s) => s.state.queueId);
  const elapsed = useElapsed();
  return (
    <View style={styles.root}>
      <AppText variant="title">In queue</AppText>
      <AppText variant="dim">{queueId === null ? "Searching for a match" : queueName(queueId)}</AppText>
      <Chip label={`Time in queue ${formatClock(elapsed)}`} />
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 } });
