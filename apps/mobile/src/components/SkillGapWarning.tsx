import { useRef, useState, type ComponentRef } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { colors, radius } from "../theme/tokens";
import { AppText } from "./AppText";
import { WarningIcon } from "./WarningIcon";

export function SkillGapWarning() {
  const icon = useRef<ComponentRef<typeof View>>(null);
  const [top, setTop] = useState<number | null>(null);
  const close = () => setTop(null);
  const open = top !== null;
  return (
    <>
      <Pressable
        ref={icon}
        accessibilityRole="button"
        accessibilityLabel="Large skill gap"
        accessibilityState={{ expanded: open }}
        hitSlop={10}
        onPress={() => icon.current?.measureInWindow((_x, y, _width, height) => setTop(y + height + 4))}
      >
        <WarningIcon size={17} color={colors.warn} glow={open ? 0.14 : 0.07} />
      </Pressable>
      {open ? (
        <Modal transparent animationType="fade" statusBarTranslucent visible onRequestClose={close}>
          <Pressable style={styles.scrim} onPress={close}>
            <View accessibilityLiveRegion="polite" style={[styles.message, { top }]}>
              <AppText style={styles.title}>Large skill gap</AppText>
              <AppText style={styles.body}>This may result in more difficult matchups.</AppText>
            </View>
          </Pressable>
        </Modal>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1 },
  message: { position: "absolute", left: 20, width: 270, gap: 2, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.warnLine, borderRadius: radius.r },
  title: { fontSize: 13, color: colors.warn },
  body: { fontSize: 12.5 },
});
