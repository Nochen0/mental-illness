import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import { RoleIcon } from "../components/RoleIcon";
import { colors, fonts, radius } from "../theme/tokens";
import { usePalette } from "../theme/mode";

type Props = { label: string; position: string; artUrl: string | null; isMe: boolean; acting: boolean; placeholder: string };

export function PlayerCard({ label, position, artUrl, isMe, acting, placeholder }: Props) {
  const palette = usePalette();
  return (
    <View style={[styles.card, { borderColor: palette.line, backgroundColor: palette.panel2 }, isMe && [styles.me, { borderColor: palette.accent }], acting && styles.acting]}>
      {artUrl ? <Image source={{ uri: artUrl }} style={styles.art} contentFit="cover" contentPosition="top" transition={200} /> : <Text style={styles.placeholder}>{placeholder}</Text>}
      <View style={styles.shade} />
      <View style={styles.role}>
        <RoleIcon position={position} size={18} />
      </View>
      {isMe ? (
        <View style={[styles.you, { backgroundColor: palette.accent }]}>
          <Text style={[styles.youText, { color: palette.accentText }]}>YOU</Text>
        </View>
      ) : null}
      <Text style={[styles.name, isMe && styles.nameMe]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, height: 68, borderRadius: radius.r, borderWidth: 1, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  me: { borderWidth: 2 },
  acting: { borderColor: colors.text, borderWidth: 2 },
  art: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  shade: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.28)" },
  placeholder: { fontFamily: fonts.semibold, fontSize: 22, color: "rgba(255,255,255,0.2)" },
  role: { position: "absolute", left: 4, top: 4 },
  you: { position: "absolute", right: 4, top: 4, paddingHorizontal: 5, paddingVertical: 2, borderRadius: 3 },
  youText: { fontFamily: fonts.monoBold, fontSize: 8.5, letterSpacing: 0.9 },
  name: { position: "absolute", left: 3, right: 3, bottom: 4, textAlign: "center", fontFamily: fonts.semibold, fontSize: 10.5, color: "#a9a9b1", textShadowColor: "#000", textShadowRadius: 4 },
  nameMe: { color: "#dcdce1", fontFamily: fonts.bold },
});
