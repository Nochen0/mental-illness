import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import { Button } from "../components/Button";
import { colors, fonts } from "../theme/tokens";
import { isMyTurn, type Focus } from "./derive";

type Props = { focus: Focus; name: string | null; subtitle: string | null; iconUrl: string | null; busy: boolean; error: string | null; onConfirm: () => void };

export function ActionDock({ focus, name, subtitle, iconUrl, busy, error, onConfirm }: Props) {
  const mine = isMyTurn(focus);
  const verb = focus.kind === "myPick" ? "Lock in" : "Ban";
  const hint = focus.kind === "intent" ? "Tap a champion to declare your intent" : mine ? `Tap a champion to ${focus.kind === "myPick" ? "hover" : "choose a ban"}` : "Browse while you wait";
  const label = mine ? (name ? `${verb} ${name}` : "Select a champion") : focus.kind === "intent" ? (name ? "Intent declared" : "Declare your intent") : "Not your turn";
  return (
    <View style={styles.root}>
      <View style={styles.sel}>
        <View style={[styles.icon, !name && styles.iconNone]}>{iconUrl ? <Image source={{ uri: iconUrl }} style={styles.image} contentFit="cover" /> : null}</View>
        <View style={styles.text}>
          <Text style={styles.name} numberOfLines={1}>{name ?? "No champion"}</Text>
          <Text style={[styles.sub, error ? styles.error : null]} numberOfLines={1}>{error ?? (name ? (subtitle ?? "") : hint)}</Text>
        </View>
      </View>
      <Button label={label} onPress={onConfirm} disabled={!mine || !name || busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginHorizontal: 14, marginBottom: 16, padding: 10, gap: 9, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line, borderRadius: 8 },
  sel: { flexDirection: "row", alignItems: "center", gap: 10, height: 44 },
  icon: { width: 44, height: 44, borderRadius: 6, borderWidth: 1, borderColor: colors.lineHi, backgroundColor: colors.panel2, overflow: "hidden" },
  iconNone: { borderStyle: "dashed", borderColor: colors.line },
  image: { width: "100%", height: "100%" },
  text: { flex: 1, minWidth: 0 },
  name: { fontFamily: fonts.black, fontSize: 17, color: colors.text, letterSpacing: -0.2 },
  sub: { fontFamily: fonts.medium, fontSize: 12, color: colors.dim },
  error: { color: colors.errorText },
});
