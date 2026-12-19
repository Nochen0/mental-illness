import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { championSplashUrl } from "../champions/ddragon";
import { RunesPanel } from "../components/RunesPanel";
import { SpellSlots } from "../components/SpellSlots";
import { useChampSelectBackdrop } from "../hooks/useChampSelectBackdrop";
import { useChampionData } from "../hooks/useChampionData";
import { colors, fonts } from "../theme/tokens";
import type { Focus } from "./derive";

type Props = { championId: number; focusKind: Focus["kind"]; actingChampionId: number | null };

const SHADE = ["rgba(9,9,10,0)", "rgba(9,9,10,0.9)"] as const;

// Shown once my pick is locked, in place of the grid and dock, as one scrolling stage: my champion's splash art, my summoner spells and my runes.
export function LoadoutPanel({ championId, focusKind, actingChampionId }: Props) {
  const { data } = useChampionData();
  // The top splash follows whoever is still picking, and shows my own champion once nobody is (the preparation phase).
  useChampSelectBackdrop(focusKind, null, actingChampionId ?? (focusKind === "other" ? championId : null));

  const champion = data?.champions[championId];
  const splash = champion ? championSplashUrl(champion) : null;

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} nestedScrollEnabled>
      <View style={styles.card}>
        {splash ? <Image source={{ uri: splash }} style={styles.art} contentFit="cover" contentPosition="top" transition={300} /> : null}
        <LinearGradient colors={SHADE} style={styles.shade} pointerEvents="none" />
        <View style={styles.caption}>
          <Text style={styles.name} numberOfLines={1}>{champion?.name ?? `Champion #${championId}`}</Text>
          {champion?.title ? <Text style={styles.title} numberOfLines={1}>{champion.title}</Text> : null}
        </View>
      </View>
      <SpellSlots />
      <RunesPanel />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 16, gap: 8 },
  card: { height: 96, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel, overflow: "hidden", justifyContent: "flex-end" },
  art: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  shade: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 },
  caption: { padding: 14 },
  name: { fontFamily: fonts.black, fontSize: 28, color: colors.text, letterSpacing: -0.4, textShadowColor: "rgba(0,0,0,0.7)", textShadowRadius: 8 },
  title: { fontFamily: fonts.medium, fontSize: 13, color: colors.dim },
});
