import type { Ward } from "@mental-illness/protocol";
import { Image } from "expo-image";
import { Pressable, StyleSheet } from "react-native";
import { wardImageUrl } from "../champions/wards";
import { colors } from "../theme/tokens";

type Props = { ward: Ward; size: number; current: boolean; onPress: () => void };

export function WardOption({ ward, size, current, onPress }: Props) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={ward.name} accessibilityState={{ selected: current }} onPress={onPress} style={[styles.option, { width: size, height: size }, current && styles.current]}>
      <Image source={{ uri: wardImageUrl(ward.imagePath) }} style={styles.image} contentFit="contain" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  option: { borderRadius: 6, borderWidth: 1, borderColor: colors.lineHi, backgroundColor: colors.panel2, overflow: "hidden" },
  current: { borderColor: colors.accent, borderWidth: 2 },
  image: { width: "100%", height: "100%" },
});
