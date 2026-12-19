import { memo } from "react";
import { StyleSheet, View } from "react-native";
import type { Player, SupportedChampSelect } from "@mental-illness/protocol";
import { championCenteredUrl } from "../champions/ddragon";
import { useChampionData } from "../hooks/useChampionData";
import { playerLabel, type Focus } from "./derive";
import { PlayerCard } from "./PlayerCard";

type Props = { cs: SupportedChampSelect; focus: Focus };

const SLOTS = [0, 1, 2, 3, 4];

// What the cards draw: both rosters, who I am, and who is acting. Anything else in the session changing (the timer) is ignored.
const actingCells = (focus: Focus): readonly number[] => (focus.kind === "waitPick" ? focus.cellIds : []);
const cardsKey = ({ cs, focus }: Props): string => JSON.stringify([cs.myTeam, cs.theirTeam, cs.localCellId, focus.kind, actingCells(focus)]);
const sameProps = (a: Props, b: Props): boolean => cardsKey(a) === cardsKey(b);

export const TeamsBox = memo(function TeamsBox({ cs, focus }: Props) {
  const { data } = useChampionData();
  const art = (p: Player | undefined) => {
    // My own card also shows the champion I have declared, so my intent stays visible during the ban phase.
    const id = p ? (p.championId > 0 ? p.championId : p.isLocal ? p.pickIntent : 0) : 0;
    const champion = id > 0 ? data?.champions[id] : undefined;
    return champion ? championCenteredUrl(champion) : null;
  };
  const acting = focus.kind === "waitPick" ? focus.cellIds : focus.kind === "myPick" ? [cs.localCellId] : [];
  const row = (team: Player[], ally: boolean) =>
    SLOTS.map((i) => {
      const p = team[i];
      return p ? (
        <PlayerCard key={p.cellId} label={playerLabel(p, i, ally)} position={p.position} artUrl={art(p)} isMe={p.isLocal} acting={acting.includes(p.cellId)} placeholder={ally ? "+" : "?"} />
      ) : (
        <PlayerCard key={`empty-${i}`} label={ally ? "" : `Enemy ${i + 1}`} position="" artUrl={null} isMe={false} acting={false} placeholder={ally ? "+" : "?"} />
      );
    });
  return (
    <View style={styles.root}>
      <View style={styles.row}>{row(cs.myTeam, true)}</View>
      <View style={styles.row}>{row(cs.theirTeam, false)}</View>
    </View>
  );
}, sameProps);

const styles = StyleSheet.create({
  root: { marginHorizontal: 14, marginTop: 6, gap: 5 },
  row: { flexDirection: "row", gap: 5 },
});
