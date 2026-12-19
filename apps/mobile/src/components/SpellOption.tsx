import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "../theme/tokens";

type Props = { name: string; iconUrl: string | null; size: number; current: boolean; other: boolean; disabled?: boolean; onPress: () => void };

// One spell in the drop-up menu. `current` is the spell in the slot being changed; `other` is the one in the other slot
// (choosing it swaps them).
export function SpellOption({ name, iconUrl, size, current, other, disabled = false, onPress }: Props) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={name} disabled={disabled} accessibilityState={{ disabled }} onPress={onPress} style={[{ width: size }, disabled && styles.disabled]}>
      <View style={[styles.icon, { width: size, height: size }, current && styles.current]}>
        {iconUrl ? <Image source={{ uri: iconUrl }} style={styles.image} contentFit="cover" /> : null}
        {other ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>OTHER</Text>
          </View>
        ) : null}
      </View>
      <Text style={[styles.name, current && styles.nameCurrent]} numberOfLines={1}>
        {name}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  icon: { borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel2, overflow: "hidden" },
  disabled: { opacity: 0.35 },
  current: { borderColor: colors.accent, borderWidth: 2 },
  image: { width: "100%", height: "100%" },
  badge: { position: "absolute", top: 3, right: 3, backgroundColor: colors.accent, borderRadius: 3, paddingHorizontal: 4, paddingVertical: 1 },
  badgeText: { fontFamily: fonts.monoBold, fontSize: 8.5, color: colors.accentText },
  name: { fontFamily: fonts.semibold, fontSize: 10, color: colors.dim, textAlign: "center", marginTop: 3 },
  nameCurrent: { color: colors.text },
});
