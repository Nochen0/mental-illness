import { memo } from "react";
import { StyleSheet, View } from "react-native";
import type { SupportedChampSelect } from "@mental-illness/protocol";
import { championIconUrl } from "../champions/ddragon";
import { AppText } from "../components/AppText";
import { useChampionData } from "../hooks/useChampionData";
import { fonts } from "../theme/tokens";
import { usePalette } from "../theme/mode";
import { BanSlot } from "./BanSlot";
import { NO_BAN_ICON } from "../theme/mode";
import { banSlots, NO_BAN_ID } from "./derive";

type Props = { cs: SupportedChampSelect; banning: boolean };

// The session object changes on every update (timer ticks, hovers), so compare only what the box draws.
const sameProps = (a: Props, b: Props): boolean => a.banning === b.banning && JSON.stringify(banSlots(a.cs)) === JSON.stringify(banSlots(b.cs));

export const BansBox = memo(function BansBox({ cs, banning }: Props) {
  const { data } = useChampionData();
  const palette = usePalette();
  const { ally, allyHover, enemy, mySlot } = banSlots(cs);
  const shown = (i: number): number | null => ally[i] ?? allyHover[i] ?? null;
  const iconOf = (id: number | null) => {
    if (id === NO_BAN_ID) return NO_BAN_ICON;
    const champion = id && data ? data.champions[id] : undefined;
    return data && champion ? championIconUrl(data.version, champion) : null;
  };
  return (
    <View style={[styles.root, { backgroundColor: palette.panel, borderColor: palette.line }]}>
      <View style={styles.group}>
        <AppText variant="mono" style={styles.label}>YOUR BANS</AppText>
        <View style={styles.slots}>
          {ally.map((id, i) => (
            <BanSlot key={i} id={shown(i)} iconUrl={iconOf(shown(i))} hidden={false} now={banning && i === mySlot} preview={id === null} />
          ))}
        </View>
      </View>
      <View style={styles.group}>
        <AppText variant="mono" style={styles.label}>ENEMY BANS</AppText>
        <View style={styles.slots}>
          {enemy.map((id, i) => (
            <BanSlot key={i} id={id} iconUrl={iconOf(id)} hidden={id === null} now={false} />
          ))}
        </View>
      </View>
    </View>
  );
}, sameProps);

const styles = StyleSheet.create({
  root: { marginHorizontal: 14, marginTop: 4, paddingHorizontal: 10, paddingVertical: 6, flexDirection: "row", gap: 14, borderWidth: 1, borderRadius: 8 },
  group: { flex: 1 },
  label: { fontFamily: fonts.monoBold, fontSize: 9, letterSpacing: 1.2, marginBottom: 3 },
  slots: { flexDirection: "row", gap: 4 },
});
