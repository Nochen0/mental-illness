import { useEffect } from "react";
import { Keyboard, StyleSheet, View } from "react-native";
import type { SupportedChampSelect } from "@mental-illness/protocol";
import { BansBox } from "./BansBox";
import { useDraftMode } from "../theme/mode";
import { useTurnAlerts } from "../hooks/useTurnAlerts";
import { countdownOf, draftModeOf, encodeBannedIds, encodeHoverMarks, findPlayer, focusOf, lockedPickId } from "./derive";
import { LoadoutPanel } from "./LoadoutPanel";
import { PhaseHeader } from "./PhaseHeader";
import { PickArea } from "./PickArea";
import { SwapBanner } from "./SwapBanner";
import { TeamsBox } from "./TeamsBox";

// Closes the search on a tap outside it, without taking the tap.
const dismissKeyboard = () => {
  Keyboard.dismiss();
  return false;
};

export function ChampSelectView({ cs }: { cs: SupportedChampSelect }) {
  const focus = focusOf(cs);
  const acting = focus.kind === "waitPick" ? focus.cellIds.flatMap((c) => findPlayer(cs, c) ?? []) : [];
  const actingChampionId = acting.find((p) => p.championId > 0)?.championId ?? null;
  const lockedId = lockedPickId(cs);
  const { msLeft, totalMs } = countdownOf(cs, focus);
  useTurnAlerts(focus, msLeft);
  // Only the ban phase and my own pick turn are coloured; everything else, others' picks included, keeps the base look.
  const mode = lockedId !== null ? null : draftModeOf(focus);
  useEffect(() => {
    useDraftMode.getState().set(mode);
    return () => useDraftMode.getState().set(null);
  }, [mode]);

  return (
    <View style={styles.root} onStartShouldSetResponder={dismissKeyboard}>
      <View onStartShouldSetResponderCapture={dismissKeyboard}>
        <PhaseHeader focus={focus} msLeft={msLeft} totalMs={totalMs} acting={acting} />
        <BansBox cs={cs} banning={focus.kind === "myBan"} revealing={focus.kind === "banReveal"} />
        <SwapBanner cs={cs} />
        <TeamsBox cs={cs} focus={focus} />
      </View>
      {lockedId !== null ? (
        <LoadoutPanel championId={lockedId} focusKind={focus.kind} actingChampionId={actingChampionId} />
      ) : (
        <PickArea focus={focus} unavailableKey={cs.unavailableChampionIds.join(",")} actingChampionId={actingChampionId} hoverKey={encodeHoverMarks(cs)} bannedKey={encodeBannedIds(cs)} blockHovers={cs.bansBlockTeammateHovers} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
