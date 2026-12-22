import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import type { Player, SupportedChampSelect } from "@mental-illness/protocol";
import { championIconUrl } from "../champions/ddragon";
import { RoleIcon } from "../components/RoleIcon";
import { useChampionData } from "../hooks/useChampionData";
import { usePalette } from "../theme/mode";
import { colors, fonts } from "../theme/tokens";
import { ClientIcon } from "./ClientIcon";
import { SWAP_ICON } from "./clientIcons";
import type { SwapKind } from "./derive";

type Props = { cs: SupportedChampSelect; kind: SwapKind; cellId: number };

const SIZE = 22;

// What would change hands: mine on the left, the teammate's on the right.
export function SwapPair({ cs, kind, cellId }: Props) {
  const palette = usePalette();
  const { data } = useChampionData();
  const side = (player: Player | undefined, index: number) => {
    if (kind === "position") return <RoleIcon position={player?.position ?? ""} size={SIZE} />;
    if (kind === "pickOrder") return <Text style={styles.number}>{index + 1}</Text>;
    const champion = data?.champions[player?.championId ?? 0];
    return <Image source={champion ? championIconUrl(data.version, champion) : null} style={[styles.face, { borderColor: palette.lineHi }]} />;
  };
  const mine = cs.myTeam.findIndex((p) => p.isLocal);
  const theirs = cs.myTeam.findIndex((p) => p.cellId === cellId);
  return (
    <View style={styles.root}>
      {side(cs.myTeam[mine], mine)}
      <View style={styles.arrows}>
        <ClientIcon uri={SWAP_ICON} size={14} color={palette.dim} />
      </View>
      {side(cs.myTeam[theirs], theirs)}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: "row", alignItems: "center", gap: 7 },
  arrows: { transform: [{ rotate: "90deg" }] },
  number: { fontFamily: fonts.monoBold, fontSize: 14, color: colors.text },
  face: { width: 24, height: 24, borderRadius: 12, borderWidth: 1 },
});
