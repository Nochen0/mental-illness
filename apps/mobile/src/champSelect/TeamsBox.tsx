import { memo, useState } from "react";
import { StyleSheet, View } from "react-native";
import type { Player, SupportedChampSelect } from "@mental-illness/protocol";
import { championCenteredUrl } from "../champions/ddragon";
import { useChampionData } from "../hooks/useChampionData";
import { useSwap } from "../hooks/useSwap";
import { draftOrderOf, playerLabel, swapDiscOf, swapsWith, turnStateOf, type Focus, type SwapOffer } from "./derive";
import { PlayerCard } from "./PlayerCard";
import { useTurnStore } from "./turnStore";
import { SwapSheet } from "./SwapSheet";
import { TeamLabel } from "./TeamLabel";

type Props = { cs: SupportedChampSelect; focus: Focus };

const SLOTS = [0, 1, 2, 3, 4];

// What the cards draw: both rosters, who I am, and who is acting. Anything else in the session changing (the timer) is ignored.
const actingCells = (focus: Focus): readonly number[] => (focus.kind === "waitPick" ? focus.cellIds : []);
const cardsKey = ({ cs, focus }: Props): string => JSON.stringify([cs.myTeam, cs.theirTeam, cs.localCellId, cs.trades, cs.pickOrderSwaps, cs.positionSwaps, cs.pickTurns, cs.myActions, cs.activeCellIds, cs.phase, focus.kind, actingCells(focus)]);
const sameProps = (a: Props, b: Props): boolean => cardsKey(a) === cardsKey(b);

export const TeamsBox = memo(function TeamsBox({ cs, focus }: Props) {
  const { data } = useChampionData();
  const [target, setTarget] = useState<{ cellId: number; label: string } | null>(null);
  const { busy, error, send } = useSwap();
  // my own card follows my tap at once; the ban action is separate, so a ban hover never lands here
  const myPick = cs.myActions.find((a) => a.type === "pick" && a.status !== "completed");
  const tappedPick = useTurnStore((s) => (myPick ? s.taps[myPick.actionId] : undefined));
  const art = (p: Player | undefined) => {
    // Allies also show the champion they are hovering or have declared; enemy intents are never sent.
    const id = p ? ((p.isLocal ? tappedPick : undefined) ?? (p.championId > 0 ? p.championId : p.pickIntent)) : 0;
    const champion = id > 0 ? data?.champions[id] : undefined;
    return champion ? championCenteredUrl(champion) : null;
  };
  const order = draftOrderOf(cs, focus);
  // an offer to me is answered from the banner
  const sheetOffers = (cellId: number) => swapsWith(cs, cellId).filter((o) => o.swap.state !== "received");
  const targetOffers = target ? sheetOffers(target.cellId) : [];
  const press = (offer: SwapOffer) => void send(offer.kind, offer.swap.state === "sent" ? "cancel" : "request", offer.swap.id).then((ok) => ok && setTarget(null));
  const discOf = (p: Player) => (p.isLocal ? null : swapDiscOf(swapsWith(cs, p.cellId)));
  // the whole row lifts together, so my name (never a disc) stays level with my teammates'
  const raised = cs.myTeam.some((p) => discOf(p) !== null);
  const row = (team: Player[], ally: boolean) =>
    SLOTS.map((i) => {
      const p = team[i];
      const label = p ? playerLabel(p, i, ally) : "";
      const mate = p && ally && !p.isLocal ? p.cellId : null;
      const swap = p && ally ? discOf(p) : null;
      return p ? (
        <PlayerCard
          key={p.cellId}
          label={label}
          position={p.position}
          artUrl={art(p)}
          isMe={p.isLocal}
          turn={turnStateOf(order, p.cellId)}
          ally={ally}
          placeholder={ally ? "+" : "?"}
          swap={swap}
          raised={ally && raised}
          onPress={mate !== null && sheetOffers(mate).length > 0 ? () => setTarget({ cellId: mate, label }) : undefined}
        />
      ) : (
        <PlayerCard key={`empty-${i}`} label={ally ? "" : `Enemy ${i + 1}`} position="" artUrl={null} isMe={false} placeholder={ally ? "+" : "?"} ally={ally} />
      );
    });
  return (
    <View style={styles.root}>
      <TeamLabel ally first={order.allyFirst === true} />
      <View style={[styles.row, styles.allies]}>{row(cs.myTeam, true)}</View>
      <TeamLabel ally={false} first={order.allyFirst === false} />
      <View style={[styles.row, styles.enemies]}>{row(cs.theirTeam, false)}</View>
      {target && targetOffers.length > 0 ? (
        <SwapSheet cs={cs} offers={targetOffers} label={target.label} busy={busy} error={error} onPress={press} onClose={() => setTarget(null)} />
      ) : null}
    </View>
  );
}, sameProps);

const styles = StyleSheet.create({
  root: { marginHorizontal: 14, marginTop: 5, gap: 5 },
  row: { flexDirection: "row", gap: 5 },
  // room for the turn tags above the ally cards and the swap discs hanging below them
  allies: { marginTop: 4, marginBottom: 13 },
  // and for the turn tags hanging off the enemy cards
  enemies: { marginBottom: 5 },
});
