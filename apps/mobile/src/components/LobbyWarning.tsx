import { useRef, useState, type ComponentRef } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { colors, radius } from "../theme/tokens";
import { AppText } from "./AppText";
import { WarningIcon } from "./WarningIcon";

const TONES = {
  warn: { color: colors.warn, line: colors.warnLine },
  bad: { color: colors.accent, line: colors.errorLine },
} as const;

type Props = { tone: keyof typeof TONES; title: string; body: string };

export function LobbyWarning({ tone, title, body }: Props) {
  const { color, line } = TONES[tone];
  const icon = useRef<ComponentRef<typeof View>>(null);
  const [top, setTop] = useState<number | null>(null);
  const close = () => setTop(null);
  const open = top !== null;
  return (
    <>
      <Pressable
        ref={icon}
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded: open }}
        hitSlop={10}
        onPress={() => icon.current?.measureInWindow((_x, y, _width, height) => setTop(y + height + 4))}
      >
        <WarningIcon size={17} color={color} glow={open ? 0.14 : 0.07} />
      </Pressable>
      {open ? (
        <Modal transparent animationType="fade" statusBarTranslucent visible onRequestClose={close}>
          <Pressable style={styles.scrim} onPress={close}>
            <View accessibilityLiveRegion="polite" style={[styles.message, { top, borderColor: line }]}>
              <AppText style={[styles.title, { color }]}>{title}</AppText>
              <AppText style={styles.body}>{body}</AppText>
            </View>
          </Pressable>
        </Modal>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1 },
  message: { position: "absolute", left: 20, width: 270, gap: 2, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: colors.bg, borderWidth: 1, borderRadius: radius.r },
  title: { fontSize: 13 },
  body: { fontSize: 12.5 },
});
