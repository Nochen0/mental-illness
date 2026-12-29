import { StyleSheet, View } from "react-native";
import { QueueActions } from "../components/QueueActions";
import { QueueStatus } from "../components/QueueStatus";
import { queueName } from "../champSelect/derive";
import { useSessionSelector } from "../hooks/useSessionSelector";

// Fallback for a queue without lobby data; LobbyScreen covers the rest.
export function QueueScreen() {
  const queueId = useSessionSelector((s) => s.state.queueId);
  return (
    <View style={styles.root}>
      <View style={styles.middle}>
        <QueueStatus title={queueId === null ? "Searching for a match" : queueName(queueId)} />
      </View>
      <View style={styles.footer}>
        <QueueActions />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  middle: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 20 },
  footer: { gap: 10, paddingBottom: 22, paddingHorizontal: 20 },
});
