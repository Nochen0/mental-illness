import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "../theme/tokens";
import { usePalette } from "../theme/mode";

type Props = { id: number | null; iconUrl: string | number | null; hidden: boolean; now: boolean };

export function BanSlot({ id, iconUrl, hidden, now }: Props) {
  const palette = usePalette();
  return (
    <View style={[styles.slot, { borderColor: now ? palette.accent : palette.line, backgroundColor: palette.panel2 }, now && styles.now]}>
      {id !== null ? (
        iconUrl ? <Image source={typeof iconUrl === "number" ? iconUrl : { uri: iconUrl }} style={styles.image} contentFit="cover" /> : null
      ) : hidden ? (
        <Text style={styles.hidden}>?</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { flex: 1, maxWidth: 27, aspectRatio: 1, borderRadius: 5, borderWidth: 1, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  now: { borderWidth: 2 },
  image: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  hidden: { fontFamily: fonts.monoBold, fontSize: 12, color: colors.dim },
});
