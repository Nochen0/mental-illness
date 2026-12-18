import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, Text, View } from "react-native";
import { championSplashUrl } from "../champions/ddragon";
import { AppText } from "../components/AppText";
import { useChampSelectBackdrop } from "../hooks/useChampSelectBackdrop";
import { useChampionData } from "../hooks/useChampionData";
import { colors, fonts } from "../theme/tokens";
import type { Focus } from "./derive";

type Props = { championId: number; focusKind: Focus["kind"]; actingChampionId: number | null };

const SLOTS = ["Summoner spells", "Runes"];
const SHADE = ["rgba(9,9,10,0)", "rgba(9,9,10,0.9)"] as const;

// Shown once my pick is locked, in place of the grid and dock. For now: my champion's splash art; spells and runes come later.
export function LoadoutPanel({ championId, focusKind, actingChampionId }: Props) {
  const { data } = useChampionData();
  // The top splash keeps following whoever is still picking.
  useChampSelectBackdrop(focusKind, null, actingChampionId);

  const champion = data?.champions[championId];
  const splash = champion ? championSplashUrl(champion) : null;

  return (
    <View style={styles.root}>
      <View style={styles.card}>
        {splash ? <Image source={{ uri: splash }} style={styles.art} contentFit="cover" contentPosition="top" transition={300} /> : null}
        <LinearGradient colors={SHADE} style={styles.shade} pointerEvents="none" />
        <View style={styles.caption}>
          <AppText variant="mono" style={styles.label}>LOCKED IN</AppText>
          <Text style={styles.name} numberOfLines={1}>{champion?.name ?? `Champion #${championId}`}</Text>
          {champion?.title ? <Text style={styles.title} numberOfLines={1}>{champion.title}</Text> : null}
        </View>
      </View>
      <View style={styles.slots}>
        {SLOTS.map((label) => (
          <View key={label} style={styles.slot}>
            <Text style={styles.slotLabel}>{label}</Text>
            <Text style={styles.slotSoon}>Soon</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, marginHorizontal: 14, marginTop: 10, marginBottom: 16, gap: 8 },
  card: { flex: 1, minHeight: 160, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel, overflow: "hidden", justifyContent: "flex-end" },
  art: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  shade: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  caption: { padding: 14 },
  label: { fontFamily: fonts.monoBold, fontSize: 10, letterSpacing: 1.2, color: colors.accent },
  name: { fontFamily: fonts.black, fontSize: 28, color: colors.text, letterSpacing: -0.4, textShadowColor: "rgba(0,0,0,0.7)", textShadowRadius: 8 },
  title: { fontFamily: fonts.medium, fontSize: 13, color: colors.dim },
  slots: { flexDirection: "row", gap: 8 },
  slot: { flex: 1, height: 56, paddingHorizontal: 12, justifyContent: "center", backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line, borderRadius: 8 },
  slotLabel: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  slotSoon: { fontFamily: fonts.mono, fontSize: 10.5, color: colors.dim },
});
