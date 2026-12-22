import type { ReactNode } from "react";
import { Modal, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "../theme/tokens";

type Props = { visible: boolean; onClose: () => void; style?: StyleProp<ViewStyle>; children: ReactNode };

// A bottom sheet over whatever screen is showing; tapping above it or pressing back closes it.
export function Sheet({ visible, onClose, style, children }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.dismiss} onPress={onClose} />
        <View style={[styles.sheet, style]}>{children}</View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.6)" },
  dismiss: { flex: 1 },
  sheet: { backgroundColor: colors.panel, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 18, paddingBottom: 26, gap: 10, borderWidth: 1, borderColor: colors.line },
});
