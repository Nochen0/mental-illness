import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import { Button } from "../components/Button";
import { NO_BAN_ICON, usePalette } from "../theme/mode";
import { colors, fonts } from "../theme/tokens";
import type { Focus } from "./derive";

type Props = { focus: Focus; name: string | null; noBan: boolean; subtitle: string | null; iconUrl: string | null; busy: boolean; error: string | null; onConfirm: () => void };

// The dock says what the turn is for: banning shows Riot's empty-champion icon until something is chosen (skipping is a choice of its own),
// picking shows an empty box. Its outline and the confirm button take the mode colour. It is one row, to leave the grid its height.
export function ActionDock({ focus, name, noBan, subtitle, iconUrl, busy, error, onConfirm }: Props) {
  const palette = usePalette();
  const picking = focus.kind === "myPick";
  const verb = picking ? "Pick" : "Ban";
  const empty = !name;
  const image: string | number | null = noBan || (empty && !picking) ? NO_BAN_ICON : iconUrl;
  return (
    <View style={[styles.root, { backgroundColor: palette.panel, borderColor: palette.mode }]}>
      <View style={[styles.icon, { borderColor: palette.lineHi, backgroundColor: palette.panel2 }, empty && (picking ? [styles.iconNone, { borderColor: palette.line }] : { borderColor: palette.mode, backgroundColor: palette.modeBg })]}>
        {image ? <Image key={image} source={typeof image === "number" ? image : { uri: image }} style={styles.image} contentFit="cover" /> : null}
      </View>
      <View style={styles.text}>
        <Text style={styles.name} numberOfLines={1}>{noBan ? "No ban" : (name ?? (picking ? "Picking" : "Banning"))}</Text>
        <Text style={[styles.sub, { color: palette.dim }, error ? styles.error : null]} numberOfLines={2}>{error ?? (noBan ? "Skip your ban this round" : name ? (subtitle ?? "") : "Tap a champion")}</Text>
      </View>
      <Button label={verb} onPress={onConfirm} disabled={!name || busy} color={palette.accent} textColor={palette.accentText} style={styles.confirm} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: "row", alignItems: "center", marginHorizontal: 14, marginBottom: 12, padding: 7, gap: 12, borderWidth: 1, borderRadius: 8 },
  icon: { width: 58, height: 58, borderRadius: 10, borderWidth: 1, overflow: "hidden" },
  iconNone: { borderStyle: "dashed" },
  image: { width: "100%", height: "100%" },
  text: { flex: 1, minWidth: 0 },
  name: { fontFamily: fonts.black, fontSize: 17, color: colors.text, letterSpacing: -0.2 },
  sub: { fontFamily: fonts.medium, fontSize: 12 },
  error: { color: colors.errorText },
  confirm: { alignSelf: "stretch", minWidth: 96 },
});
