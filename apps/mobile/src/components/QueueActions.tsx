import { StyleSheet } from "react-native";
import { useQueueCommand } from "../hooks/useQueueCommand";
import { colors } from "../theme/tokens";
import { AppText } from "./AppText";
import { Button } from "./Button";

export function QueueActions() {
  const { run, pending, error } = useQueueCommand("cancelQueue");
  return (
    <>
      {error ? <AppText variant="dim" style={styles.error}>{error}</AppText> : null}
      <Button label={pending ? "Cancelling…" : "Cancel"} variant="ghost" disabled={pending} onPress={() => void run()} style={styles.cancel} />
    </>
  );
}

const styles = StyleSheet.create({
  cancel: { alignSelf: "stretch" },
  error: { color: colors.errorText, fontSize: 13, textAlign: "center" },
});
