import { Modal, Pressable, StyleSheet, View } from "react-native";
import { colors, radius } from "../theme/tokens";
import { AppText } from "./AppText";
import { Button } from "./Button";

type Props = { visible: boolean; title: string; body: string; cancelLabel: string; confirmLabel: string; onCancel: () => void; onConfirm: () => void };

export function ConfirmDialog({ visible, title, body, cancelLabel, confirmLabel, onCancel, onConfirm }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onCancel}>
      <View style={styles.scrim}>
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={onCancel} />
        <View style={styles.dialog}>
          <AppText variant="heading">{title}</AppText>
          <AppText variant="dim">{body}</AppText>
          <View style={styles.actions}>
            <Button label={cancelLabel} variant="ghost" onPress={onCancel} style={styles.action} />
            <Button label={confirmLabel} onPress={onConfirm} style={styles.action} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: "center", padding: 28, backgroundColor: "rgba(0,0,0,0.7)" },
  dialog: { padding: 20, gap: 6, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line, borderRadius: radius.tile },
  actions: { flexDirection: "row", gap: 10, marginTop: 14 },
  action: { flex: 1 },
});
