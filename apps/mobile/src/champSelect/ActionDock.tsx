import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import { Button } from "../components/Button";
import { NO_BAN_ICON, usePalette } from "../theme/mode";
import { colors, fonts } from "../theme/tokens";
import type { Focus } from "./derive";

type Props = { focus: Focus; name: string | null; noBan: boolean; subtitle: string | null; iconUrl: string | null; busy: boolean; error: string | null; onConfirm: () => void };

// The dock says what the turn is for: banning shows Riot's empty-champion icon until something is chosen (skipping is a choice of its own),
// picking shows an empty box. Its outline and the confirm button take the mode colour.
export function ActionDock({ focus, name, noBan, subtitle, iconUrl, busy, error, onConfirm }: Props) {
  const palette = usePalette();
  const picking = focus.kind === "myPick";
  const verb = picking ? "Pick" : "Ban";
  const hint = `Tap a champion to ${picking ? "hover" : "choose a ban"}`;
  const label = noBan ? "Ban nothing" : name ? `${verb} ${name}` : `Select a champion to ${picking ? "pick" : "ban"}`;
  const empty = !name;
  const image: string | number | null = noBan || (empty && !picking) ? NO_BAN_ICON : iconUrl;
  return (
    <View style={[styles.root, { backgroundColor: palette.panel, borderColor: palette.mode }]}>
      <View style={styles.sel}>
        <View style={[styles.icon, { borderColor: palette.lineHi, backgroundColor: palette.panel2 }, empty && (picking ? [styles.iconNone, { borderColor: palette.line }] : { borderColor: palette.mode, backgroundColor: palette.modeBg })]}>
          {image ? <Image key={image} source={typeof image === "number" ? image : { uri: image }} style={styles.image} contentFit="cover" /> : null}
        </View>
        <View style={styles.text}>
          <Text style={styles.name} numberOfLines={1}>{noBan ? "No ban" : (name ?? (picking ? "Picking a champion" : "Banning a champion"))}</Text>
          <Text style={[styles.sub, { color: palette.dim }, error ? styles.error : null]} numberOfLines={1}>{error ?? (noBan ? "Skip your ban this round" : name ? (subtitle ?? "") : hint)}</Text>
        </View>
      </View>
      <Button label={label} onPress={onConfirm} disabled={!name || busy} color={palette.accent} textColor={palette.accentText} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginHorizontal: 14, marginBottom: 16, padding: 10, gap: 9, borderWidth: 1, borderRadius: 8 },
  sel: { flexDirection: "row", alignItems: "center", gap: 10, height: 44 },
  icon: { width: 44, height: 44, borderRadius: 6, borderWidth: 1, overflow: "hidden" },
  iconNone: { borderStyle: "dashed" },
  image: { width: "100%", height: "100%" },
  text: { flex: 1, minWidth: 0 },
  name: { fontFamily: fonts.black, fontSize: 17, color: colors.text, letterSpacing: -0.2 },
  sub: { fontFamily: fonts.medium, fontSize: 12 },
  error: { color: colors.errorText },
});
