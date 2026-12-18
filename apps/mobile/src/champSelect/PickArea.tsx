import { championIconUrl } from "../champions/ddragon";
import { ChampionPicker } from "../components/ChampionPicker";
import { useChampSelectBackdrop } from "../hooks/useChampSelectBackdrop";
import { useChampionData } from "../hooks/useChampionData";
import { useSelectableIds } from "../hooks/useSelectableIds";
import { useTurnActions } from "../hooks/useTurnActions";
import { ActionDock } from "./ActionDock";
import { isMyTurn, listKind, type Focus } from "./derive";

type Props = { focus: Focus; unavailableKey: string; actingChampionId: number | null };

// Owns my selection, so tapping a champion rerenders the grid and dock but not the header, bans or teams.
export function PickArea({ focus, unavailableKey, actingChampionId }: Props) {
  const { data } = useChampionData();
  const mine = isMyTurn(focus);
  const ids = useSelectableIds(listKind(focus), unavailableKey);
  const { selectedId, busy, error, select, confirm } = useTurnActions(focus);
  useChampSelectBackdrop(focus.kind, selectedId, actingChampionId);

  const selected = selectedId !== null ? data?.champions[selectedId] : undefined;
  const selectedName = selectedId === null ? null : (selected?.name ?? `Champion #${selectedId}`);

  return (
    <>
      <ChampionPicker ids={ids} selectedId={mine ? selectedId : null} onSelect={select} />
      <ActionDock
        focus={focus}
        name={mine ? selectedName : null}
        subtitle={selected?.title ?? null}
        iconUrl={mine && data && selected ? championIconUrl(data.version, selected) : null}
        busy={busy}
        error={error}
        onConfirm={() => void confirm()}
      />
    </>
  );
}
