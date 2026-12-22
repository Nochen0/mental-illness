import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import type { SupportedChampSelect } from "@mental-illness/protocol";
import { BansBox } from "./BansBox";
import { useDraftMode } from "../theme/mode";
import { countdownOf, draftModeOf, draftOrderOf, nextTurnLine, encodeBannedIds, encodeHoverMarks, findPlayer, focusOf, lockedPickId } from "./derive";
import { LoadoutPanel } from "./LoadoutPanel";
import { PhaseHeader } from "./PhaseHeader";
import { PickArea } from "./PickArea";
import { SwapBanner } from "./SwapBanner";
import { TeamsBox } from "./TeamsBox";

export function ChampSelectView({ cs }: { cs: SupportedChampSelect }) {
  const focus = focusOf(cs);
  const acting = focus.kind === "waitPick" ? focus.cellIds.flatMap((c) => findPlayer(cs, c) ?? []) : [];
  const actingChampionId = acting.find((p) => p.championId > 0)?.championId ?? null;
  const lockedId = lockedPickId(cs);
  const { msLeft, totalMs } = countdownOf(cs);
  const order = draftOrderOf(cs, focus);
  // The declare-intent phase and the final loadout keep the base look; only a live ban or pick turn is coloured.
  const mode = lockedId !== null ? null : draftModeOf(focus);
  useEffect(() => {
    useDraftMode.getState().set(mode);
    return () => useDraftMode.getState().set(null);
  }, [mode]);

  return (
    <View style={styles.root}>
      <PhaseHeader focus={focus} msLeft={msLeft} totalMs={totalMs} acting={acting} nextLine={nextTurnLine(cs, order)} />
      <BansBox cs={cs} banning={focus.kind === "myBan"} />
      <SwapBanner cs={cs} />
      <TeamsBox cs={cs} focus={focus} />
      {lockedId !== null ? (
        <LoadoutPanel championId={lockedId} focusKind={focus.kind} actingChampionId={actingChampionId} />
      ) : (
        <PickArea focus={focus} unavailableKey={cs.unavailableChampionIds.join(",")} actingChampionId={actingChampionId} hoverKey={encodeHoverMarks(cs)} bannedKey={encodeBannedIds(cs)} blockHovers={cs.bansBlockTeammateHovers} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
