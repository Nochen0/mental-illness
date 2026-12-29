import { StyleSheet, Text, View } from "react-native";
import type { Player } from "@mental-illness/protocol";
import { RoleIcon } from "../components/RoleIcon";
import { useChampionData } from "../hooks/useChampionData";
import { colors, fonts } from "../theme/tokens";
import type { Focus } from "./derive";

type Props = { focus: Focus; acting: Player[] };

const OTHER_LINE: Record<string, string> = {
  Planning: "Waiting for the ban phase",
  "Final picks": "Spells and runes",
  "Game starting": "Starting the game",
};

export function PhaseLine({ focus, acting }: Props) {
  const { data } = useChampionData();
  if (focus.kind === "intent") return <Text style={styles.line}>Declare your pick</Text>;
  if (focus.kind === "myBan") return <Text style={styles.line}>Ban a champion</Text>;
  if (focus.kind === "myPick") return <Text style={styles.line}>Pick your champion</Text>;
  if (focus.kind === "waitBans" || (focus.kind === "waitPick" && acting.every((p) => p.championId <= 0))) return <Text style={styles.line}>Waiting for others</Text>;
  if (focus.kind === "banReveal") return <Text style={styles.line} numberOfLines={1}>{focus.line}</Text>;
  if (focus.kind === "waitPick") {
    return (
      <View style={styles.row}>
        {acting.map((p) => (
          <View key={p.cellId} style={styles.who}>
            <RoleIcon position={p.position} size={22} />
            <Text style={[styles.line, acting.length > 1 && styles.lineSmall]} numberOfLines={1}>
              {(p.championId > 0 ? data?.champions[p.championId]?.name : undefined) ?? "…"}
            </Text>
          </View>
        ))}
      </View>
    );
  }
  return <Text style={styles.line}>{OTHER_LINE[focus.label] ?? "Waiting"}</Text>;
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  who: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 },
  lineSmall: { fontSize: 15 },
  line: { fontFamily: fonts.black, fontSize: 18, color: colors.text, letterSpacing: -0.2, textShadowColor: "rgba(0,0,0,0.7)", textShadowRadius: 6 },
});
