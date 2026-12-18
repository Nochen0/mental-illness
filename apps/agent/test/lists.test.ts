import { describe, expect, test } from "bun:test";
import type { SupportedChampSelect } from "@mental-illness/protocol";
import { bannableChampionIds, pickableChampionIds, teammateHoverIds } from "../src/champSelect/lists";

const player = (cellId: number, pickIntent: number, isLocal = false) => ({
  cellId, name: null, championId: 0, pickIntent, position: "", spell1Id: 0, spell2Id: 0, isLocal,
});
const cs = (over: Partial<SupportedChampSelect> = {}): SupportedChampSelect => ({
  supported: true, localCellId: 0, phase: "banPick", msLeft: 1, totalMs: 1,
  myTeam: [player(0, 7, true), player(1, 8), player(2, 0)], theirTeam: [],
  myActions: [], activeCellIds: [], bans: [], unavailableChampionIds: [3], bansBlockTeammateHovers: true, ...over,
});

describe("champion lists", () => {
  test("pickable removes taken champions", () => {
    expect(pickableChampionIds(cs(), [1, 2, 3, 0])).toEqual([1, 2]);
  });
  test("teammate hovers exclude the local player", () => {
    expect(teammateHoverIds(cs())).toEqual([8]);
  });
  test("bannable = pool - taken - teammate hovers", () => {
    expect(bannableChampionIds(cs(), [1, 3, 7, 8, 9])).toEqual([1, 7, 9]);
  });
  test("teammate hovers only block when the queue says so", () => {
    expect(bannableChampionIds(cs({ bansBlockTeammateHovers: false }), [1, 3, 7, 8, 9])).toEqual([1, 7, 8, 9]);
  });
});
