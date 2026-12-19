import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "../theme/tokens";
import { NO_BAN_ID } from "./derive";
import { usePalette } from "../theme/mode";

type Props = { id: number | null; iconUrl: string | number | null; hidden: boolean; now: boolean; preview?: boolean };

export function BanSlot({ id, iconUrl, hidden, now, preview = false }: Props) {
  const palette = usePalette();
  return (
    <View style={[styles.slot, { borderColor: now ? palette.accent : palette.line, backgroundColor: palette.panel2 }, now && styles.now]}>
      {id !== null ? (
        <>
          {iconUrl ? <Image source={typeof iconUrl === "number" ? iconUrl : { uri: iconUrl }} style={styles.image} contentFit="cover" /> : null}
          {/* a skipped ban shows the empty-champion icon as it is: nothing was banned, so no dimming or slash */}
          {id === NO_BAN_ID ? null : <View style={styles.dim} />}
          {id === NO_BAN_ID || preview ? null : <View style={styles.cross} />}
        </>
      ) : hidden ? (
        <Text style={styles.hidden}>?</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { flex: 1, maxWidth: 34, aspectRatio: 1, borderRadius: 5, borderWidth: 1, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  now: { borderWidth: 2 },
  image: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  dim: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.55)" },
  cross: { position: "absolute", width: 60, height: 2, backgroundColor: colors.bad, transform: [{ rotate: "-45deg" }] },
  hidden: { fontFamily: fonts.monoBold, fontSize: 12, color: colors.dim },
});
