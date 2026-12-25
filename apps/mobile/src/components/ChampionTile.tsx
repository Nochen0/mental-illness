import { Image } from "expo-image";
import { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { selectedOf, useTurnStore } from "../champSelect/turnStore";
import { colors, fonts, radius } from "../theme/tokens";
import { RoleIcon } from "./RoleIcon";
import { TileRing } from "./TileRing";

// `mark` is the role of a teammate hovering this champion (empty if unknown), null when nobody is. A blocked tile cannot be picked.
type Props = { id: number; name: string; iconUrl: string | number | null; mark: string | null; blocked: boolean; banned: boolean; onSelect: (id: number) => void };

// Memoized, and each reads its own selected state: a tap rerenders only the two tiles that change. `onSelect` must be stable.
export const ChampionTile = memo(function ChampionTile({ id, name, iconUrl, mark, blocked, banned, onSelect }: Props) {
  const selected = useTurnStore((s) => selectedOf(s) === id);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={name} disabled={blocked || banned} onPress={() => onSelect(id)} style={blocked && styles.blocked}>
      <View>
        <View style={styles.icon}>
          {iconUrl ? <Image source={typeof iconUrl === "number" ? iconUrl : { uri: iconUrl }} style={styles.image} contentFit="cover" transition={150} cachePolicy="memory-disk" /> : <Text style={styles.placeholder}>?</Text>}
          {banned ? (
            <>
              <View style={styles.grey} />
              <View style={styles.dim} />
              <View style={styles.cross} />
            </>
          ) : null}
          {mark !== null && !banned ? (
            <View style={styles.mark}>
              <RoleIcon position={mark} size={13} />
              {mark === "" ? <Text style={styles.markText}>!</Text> : null}
            </View>
          ) : null}
        </View>
        {selected ? <TileRing /> : null}
      </View>
      <Text style={[styles.name, selected && styles.nameSelected]} numberOfLines={1}>
        {name}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  grey: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "#000", mixBlendMode: "saturation" },
  dim: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.4)" },
  cross: { position: "absolute", width: 90, height: 2, backgroundColor: colors.bad, transform: [{ rotate: "-45deg" }] },
  blocked: { opacity: 0.4 },
  mark: { position: "absolute", left: 3, top: 3, minWidth: 18, height: 18, borderRadius: 4, backgroundColor: "rgba(0,0,0,0.7)", alignItems: "center", justifyContent: "center" },
  markText: { fontFamily: fonts.monoBold, fontSize: 11, color: colors.text },
  icon: { aspectRatio: 1, borderRadius: radius.tile, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", backgroundColor: "rgba(255,255,255,0.06)", overflow: "hidden", alignItems: "center", justifyContent: "center" },
  image: { width: "100%", height: "100%" },
  placeholder: { fontFamily: fonts.monoBold, fontSize: 14, color: colors.dim },
  name: { fontFamily: fonts.semibold, fontSize: 10, color: colors.dim, textAlign: "center", marginTop: 3 },
  nameSelected: { color: colors.text },
});
