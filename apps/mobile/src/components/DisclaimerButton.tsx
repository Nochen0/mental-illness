import { RIOT_DISCLAIMER } from "@mental-illness/protocol";
import { useRef, useState, type ComponentRef } from "react";
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View, type StyleProp, type ViewStyle } from "react-native";
import { colors, fonts, radius } from "../theme/tokens";
import { InfoIcon } from "./InfoIcon";

type Spot = { top: number; right: number };

export function DisclaimerButton({ style }: { style?: StyleProp<ViewStyle> }) {
  const button = useRef<ComponentRef<typeof View>>(null);
  const { width: windowWidth } = useWindowDimensions();
  const [spot, setSpot] = useState<Spot | null>(null);

  const open = () => button.current?.measureInWindow((x, y, width, height) => setSpot({ top: y + height + 6, right: windowWidth - (x + width) }));
  const close = () => setSpot(null);

  return (
    <>
      <Pressable ref={button} accessibilityRole="button" accessibilityLabel="Legal notice" hitSlop={6} onPress={open} style={[styles.button, style]}>
        <InfoIcon color={colors.dim} />
      </Pressable>
      {spot ? (
        <Modal transparent animationType="fade" statusBarTranslucent visible onRequestClose={close}>
          <Pressable style={styles.scrim} onPress={close}>
            <View style={[styles.bubble, spot]}>
              <Text style={styles.text}>{RIOT_DISCLAIMER}</Text>
            </View>
          </Pressable>
        </Modal>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  button: { width: 34, minHeight: 34, alignItems: "center", justifyContent: "center", backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line, borderRadius: radius.rs },
  scrim: { flex: 1 },
  bubble: { position: "absolute", width: 260, padding: 12, backgroundColor: colors.panel2, borderWidth: 1, borderColor: colors.lineHi, borderRadius: radius.r },
  text: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 17, color: colors.text },
});
