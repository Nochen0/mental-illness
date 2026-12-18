import type { SupportedChampSelect } from "@mental-illness/protocol";

// Three different sets, never mixed: a summoner can only hover and pick champions they own, but can ban any champion.
//   owned    - what the account owns (not draft state)
//   pickable - the client's pickable list (owned, allowed in this queue), minus completed bans and picks
//   bannable - every champion in the game, minus completed bans and picks. Champions teammates are hovering stay in the
//              list: the phone shows them dimmed when the queue forbids banning them (bansBlockTeammateHovers), and
//              the ban command refuses them

const unique = (ids: Iterable<number>): number[] => [...new Set(ids)].sort((a, b) => a - b);

export function pickableChampionIds(cs: SupportedChampSelect, clientPickable: number[]): number[] {
  const taken = new Set(cs.unavailableChampionIds);
  return unique(clientPickable.filter((id) => id > 0 && !taken.has(id)));
}

// the local player's own hover does not block them
export function teammateHoverIds(cs: SupportedChampSelect): number[] {
  return unique(cs.myTeam.filter((p) => !p.isLocal && p.pickIntent > 0).map((p) => p.pickIntent));
}

export function bannableChampionIds(cs: SupportedChampSelect, pool: number[]): number[] {
  const blocked = new Set(cs.unavailableChampionIds);
  return unique(pool.filter((id) => id > 0 && !blocked.has(id)));
}
