import { useMemo, useState } from "react";
import { Keyboard } from "react-native";
import { championIconUrl } from "../champions/ddragon";
import { ChampionPicker } from "../components/ChampionPicker";
import { useChampSelectBackdrop } from "../hooks/useChampSelectBackdrop";
import { useChampionData } from "../hooks/useChampionData";
import { useSelectableIds } from "../hooks/useSelectableIds";
import { useTurnActions } from "../hooks/useTurnActions";
import { ActionDock } from "./ActionDock";
import { decodeBannedIds, decodeHoverMarks, isMyTurn, listKind, NO_BAN_ID, withoutNonChampions, type Focus } from "./derive";

type Props = { focus: Focus; unavailableKey: string; actingChampionId: number | null; hoverKey: string; bannedKey: string; blockHovers: boolean };

// A tap rerenders this for the dock, but not the grid, the header, bans or teams.
export function PickArea({ focus, unavailableKey, actingChampionId, hoverKey, bannedKey, blockHovers }: Props) {
  const { data } = useChampionData();
  const kind = listKind(focus);
  const allIds = useSelectableIds(kind, unavailableKey);
  // only the ban list can hold entries that are not champions; the pick lists come from what I own
  const ids = useMemo(() => (kind === "bannable" && allIds && data ? withoutNonChampions(allIds, (id) => id in data.champions) : allIds), [kind, allIds, data]);
  // Teammates' hovers only matter when banning. The map is a dependency of the picker's list, so its identity is kept.
  const marks = useMemo(() => (kind === "bannable" ? decodeHoverMarks(hoverKey) : null), [kind, hoverKey]);
  const { selectedId, busy, error, select, confirm } = useTurnActions(focus);
  const [confirmed, setConfirmed] = useState(0);
  const onConfirm = async () => {
    Keyboard.dismiss();
    if (await confirm()) setConfirmed((n) => n + 1);
  };
  // the reveal opens no new turn, so it keeps the search I started while waiting on bans
  const resetKind = focus.kind === "banReveal" ? "waitBans" : focus.kind;
  useChampSelectBackdrop(focus.kind, selectedId, actingChampionId);

  const banned = useMemo(() => decodeBannedIds(bannedKey), [bannedKey]);

  const selected = selectedId !== null ? data?.champions[selectedId] : undefined;
  const noBan = selectedId === NO_BAN_ID;
  const selectedName = selectedId === null ? null : noBan ? "No ban" : (selected?.name ?? `Champion #${selectedId}`);

  return (
    <>
      <ChampionPicker ids={ids} onSelect={select} marks={marks} blockMarked={blockHovers} banned={banned} resetKey={`${resetKind}:${confirmed}`} allowNoBan={focus.kind === "myBan"} />
      {isMyTurn(focus) ? (
        <ActionDock
          focus={focus}
          name={selectedName}
          noBan={noBan}
          subtitle={selected?.title ?? null}
          iconUrl={data && selected ? championIconUrl(data.version, selected) : null}
          busy={busy}
          error={error}
          onConfirm={() => void onConfirm()}
        />
      ) : null}
    </>
  );
}
