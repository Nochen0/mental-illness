import { Image } from "expo-image";
import { Pressable, StyleSheet } from "react-native";
import { colors } from "../theme/tokens";

export type PerkKind = "keystone" | "minor" | "shard";

type Props = { uri: string; kind: PerkKind; on: boolean; ringColor: string; label: string; onPress: () => void };

const SIZE: Record<PerkKind, number> = { keystone: 64, minor: 50, shard: 34 };
const OFF_RING = "#4a4a50";

// One rune: round with a ring, or a bare icon for a keystone. Unselected ones are dimmed.
export function RunePerk({ uri, kind, on, ringColor, label, onPress }: Props) {
  const size = SIZE[kind];
  const ringed = kind !== "keystone";
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      hitSlop={4}
      style={[
        styles.base,
        { width: size, height: size, borderRadius: size / 2, opacity: on ? 1 : 0.4 },
        ringed && { borderWidth: kind === "shard" ? 1.5 : 2, borderColor: on ? ringColor : OFF_RING, backgroundColor: "#141416" },
      ]}
    >
      <Image source={{ uri }} style={{ width: ringed ? size * (kind === "shard" ? 0.68 : 0.78) : size, height: ringed ? size * (kind === "shard" ? 0.68 : 0.78) : size }} contentFit="contain" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: "center", justifyContent: "center", backgroundColor: "transparent", borderColor: colors.line },
});
