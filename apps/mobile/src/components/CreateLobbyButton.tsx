import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useCreateLobby } from "../hooks/useCreateLobby";
import { colors } from "../theme/tokens";
import { AppText } from "./AppText";
import { Button } from "./Button";
import { QueueMenu } from "./QueueMenu";

type Props = { label: string; variant?: "primary" | "ghost"; current?: number | null };

// Opens the mode list and asks the agent to create (or switch to) a lobby for the chosen mode.
export function CreateLobbyButton({ label, variant = "primary", current = null }: Props) {
  const { create, pending, error } = useCreateLobby();
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.root}>
      {error ? <AppText variant="dim" style={styles.error}>{error}</AppText> : null}
      <Button label={pending ? "Creating…" : label} variant={variant} disabled={pending} onPress={() => setOpen(true)} style={styles.button} />
      {open ? (
        <QueueMenu
          current={current}
          onChoose={(queueId) => {
            setOpen(false);
            void create(queueId);
          }}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: "center", gap: 8, alignSelf: "stretch" },
  button: { alignSelf: "stretch" },
  error: { color: colors.errorText, fontSize: 13, textAlign: "center" },
});
