import { ScrollView, StyleSheet } from "react-native";
import { RunesPanel } from "../components/RunesPanel";
import { SkinHero } from "../components/SkinHero";
import { SpellSlots } from "../components/SpellSlots";
import { useChampionData } from "../hooks/useChampionData";
import type { Focus } from "./derive";

type Props = { championId: number; focusKind: Focus["kind"]; actingChampionId: number | null };

// Shown once my pick is locked, in place of the grid and dock, as one scrolling stage: my champion's splash art, my summoner spells and my runes.
export function LoadoutPanel({ championId, focusKind, actingChampionId }: Props) {
  const { data } = useChampionData();
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} nestedScrollEnabled>
      <SkinHero key={championId} championId={championId} champion={data?.champions[championId]} focusKind={focusKind} actingChampionId={actingChampionId} />
      <SpellSlots />
      <RunesPanel />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 16, gap: 8 },
});
