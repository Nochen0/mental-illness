import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import { colors, fonts } from "../theme/tokens";

type Props = { id: number | null; iconUrl: string | null; hidden: boolean; now: boolean };

export function BanSlot({ id, iconUrl, hidden, now }: Props) {
  return (
    <View style={[styles.slot, id === null && styles.empty, now && styles.now]}>
      {id !== null ? (
        <>
          {iconUrl ? <Image source={{ uri: iconUrl }} style={styles.image} contentFit="cover" /> : null}
          <View style={styles.dim} />
          <View style={styles.cross} />
        </>
      ) : hidden ? (
        <Text style={styles.hidden}>?</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { flex: 1, maxWidth: 34, aspectRatio: 1, borderRadius: 5, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel2, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  empty: { borderColor: colors.line },
  now: { borderColor: colors.accent, borderWidth: 2 },
  image: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  dim: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.55)" },
  cross: { position: "absolute", width: 60, height: 2, backgroundColor: colors.bad, transform: [{ rotate: "-45deg" }] },
  hidden: { fontFamily: fonts.monoBold, fontSize: 12, color: colors.dim },
});
