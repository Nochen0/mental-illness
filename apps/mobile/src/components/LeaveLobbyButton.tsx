import { useState } from "react";
import { Pressable, StyleSheet } from "react-native";
import { colors } from "../theme/tokens";
import { ConfirmDialog } from "./ConfirmDialog";
import { ExitIcon } from "./ExitIcon";

type Props = { confirm: boolean; pending: boolean; onLeave: () => void };

export function LeaveLobbyButton({ confirm, pending, onLeave }: Props) {
  const [asking, setAsking] = useState(false);
  const close = () => setAsking(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Leave lobby"
        disabled={pending}
        onPress={() => (confirm ? setAsking(true) : onLeave())}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <ExitIcon color={pending ? colors.lineHi : colors.dim} />
      </Pressable>
      <ConfirmDialog
        visible={asking}
        title="Leave lobby?"
        body="You'll need an invite to rejoin."
        cancelLabel="Stay"
        confirmLabel="Leave"
        onCancel={close}
        onConfirm={() => {
          close();
          onLeave();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.6 },
});
