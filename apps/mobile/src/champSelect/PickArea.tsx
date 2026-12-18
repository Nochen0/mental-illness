import { useMemo } from "react";
import { championIconUrl } from "../champions/ddragon";
import { ChampionPicker } from "../components/ChampionPicker";
import { useChampSelectBackdrop } from "../hooks/useChampSelectBackdrop";
import { useChampionData } from "../hooks/useChampionData";
import { useSelectableIds } from "../hooks/useSelectableIds";
import { useTurnActions } from "../hooks/useTurnActions";
import { ActionDock } from "./ActionDock";
import { canSelect, decodeBannedIds, decodeHoverMarks, listKind, type Focus } from "./derive";

type Props = { focus: Focus; unavailableKey: string; actingChampionId: number | null; hoverKey: string; bannedKey: string; blockHovers: boolean };

// Owns my selection, so tapping a champion rerenders the grid and dock but not the header, bans or teams.
export function PickArea({ focus, unavailableKey, actingChampionId, hoverKey, bannedKey, blockHovers }: Props) {
  const { data } = useChampionData();
  const selecting = canSelect(focus);
  const kind = listKind(focus);
  const ids = useSelectableIds(kind, unavailableKey);
  // Teammates' hovers only matter when banning. The map is a dependency of the picker's list, so its identity is kept.
  const marks = useMemo(() => (kind === "bannable" ? decodeHoverMarks(hoverKey) : null), [kind, hoverKey]);
  const { selectedId, busy, error, select, confirm } = useTurnActions(focus);
  useChampSelectBackdrop(focus.kind, selectedId, actingChampionId);

  const banned = useMemo(() => decodeBannedIds(bannedKey), [bannedKey]);

  const selected = selectedId !== null ? data?.champions[selectedId] : undefined;
  const selectedName = selectedId === null ? null : (selected?.name ?? `Champion #${selectedId}`);

  return (
    <>
      <ChampionPicker ids={ids} selectedId={selecting ? selectedId : null} onSelect={select} marks={marks} blockMarked={blockHovers} banned={banned} />
      {selecting ? (
        <ActionDock
          focus={focus}
          name={selectedName}
          subtitle={selected?.title ?? null}
          iconUrl={data && selected ? championIconUrl(data.version, selected) : null}
          busy={busy}
          error={error}
          onConfirm={() => void confirm()}
        />
      ) : null}
    </>
  );
}
