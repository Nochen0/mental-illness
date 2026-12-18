import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "../theme/tokens";

type Props = { iconUrl: string | null; keyLabel: string | null; label: string; open: boolean; onPress: () => void };

export function SpellSlotButton({ iconUrl, keyLabel, label, open, onPress }: Props) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.slot, open && styles.open]}>
      {iconUrl ? <Image source={{ uri: iconUrl }} style={styles.image} contentFit="cover" /> : null}
      {keyLabel ? (
        <View style={styles.key}>
          <Text style={styles.keyText}>{keyLabel}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  slot: { width: 48, height: 48, borderRadius: 6, borderWidth: 1, borderColor: colors.lineHi, backgroundColor: colors.panel2, overflow: "hidden" },
  open: { borderColor: colors.accent, borderWidth: 2 },
  image: { width: "100%", height: "100%" },
  key: { position: "absolute", left: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.8)", paddingHorizontal: 4, paddingVertical: 1, borderTopRightRadius: 6 },
  keyText: { fontFamily: fonts.monoBold, fontSize: 9, color: colors.text },
});
