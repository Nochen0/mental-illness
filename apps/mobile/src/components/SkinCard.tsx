import { Image } from "expo-image";
import { memo } from "react";
import { Pressable, StyleSheet } from "react-native";
import { colors, radius } from "../theme/tokens";
import { LockedArt } from "./LockedArt";

export const SKIN_CARD_WIDTH = 46;

type Props = { index: number; uri: string; name: string; locked: boolean; viewed: boolean; chosen: boolean; onPress: (index: number) => void };

export const SkinCard = memo(function SkinCard({ index, uri, name, locked, viewed, chosen, onPress }: Props) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={locked ? `${name}, not owned` : name} accessibilityState={{ selected: chosen }} onPress={() => onPress(index)} style={[styles.card, viewed && styles.viewed, chosen && styles.chosen]}>
      <Image source={{ uri }} style={styles.art} contentFit="cover" cachePolicy="memory-disk" />
      {locked ? <LockedArt /> : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: { width: SKIN_CARD_WIDTH, height: 70, borderRadius: radius.rs, borderWidth: 2, borderColor: "transparent", backgroundColor: colors.panel2, overflow: "hidden" },
  viewed: { borderColor: colors.text },
  chosen: { borderColor: colors.accent },
  art: { width: "100%", height: "100%" },
});
