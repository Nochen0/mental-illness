import { describe, expect, test } from "bun:test";
import type { SupportedChampSelect } from "@mental-illness/protocol";
import { translateChampSelect } from "../src/lcu/translate";
import { parseSession } from "../src/lcu/translate/champSelect";
import { blindPick, patchAction, patchPlayer, rankedDraft, withSwaps, withTimer } from "./sessions";

const supported = (raw: unknown): SupportedChampSelect => {
  const cs = translateChampSelect(raw);
  if (!cs || !cs.supported) throw new Error("expected a supported champ select");
  return cs;
};

describe("which action is mine", () => {
  test("matches actorCellId to localPlayerCellId", () => {
    const cs = supported(rankedDraft({ local: 2 }));
    expect(cs.myActions).toEqual([
      { actionId: 2, type: "ban", championId: 0, status: "inProgress" },
      { actionId: 14, type: "pick", championId: 0, status: "pending" },
    ]);
  });

  test("follows a different local cell between games", () => {
    expect(supported(rankedDraft({ local: 0 })).myActions.map((a) => a.actionId)).toEqual([0, 10]);
    expect(supported(rankedDraft({ local: 9 })).myActions.map((a) => a.actionId)).toEqual([9, 19]);
  });

  test("the ten_bans_reveal pseudo-action is never mine or active", () => {
    let s = rankedDraft();
    for (let i = 0; i < 10; i++) s = patchAction(s, i, { isInProgress: false, completed: true });
    s = patchAction(s, 102, { isInProgress: true });
    const cs = supported(s);
    expect(cs.activeCellIds).toEqual([]);
    expect(cs.myActions.some((a) => a.actionId === 102)).toBe(false);
  });

  test("completed wins over isInProgress", () => {
    const cs = supported(patchAction(rankedDraft(), 2, { completed: true, isInProgress: true, championId: 119 }));
    expect(cs.myActions[0]?.status).toBe("completed");
  });

  test("simultaneous bans make every banning cell active", () => {
    expect(supported(rankedDraft()).activeCellIds).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  test("a pick turn makes only that cell's action in progress", () => {
    let s = rankedDraft();
    for (let i = 0; i < 10; i++) s = patchAction(s, i, { isInProgress: false, completed: true });
    s = patchAction(s, 102, { completed: true });
    s = patchAction(s, 11, { isInProgress: true });
    s = patchAction(s, 12, { isInProgress: true });
    expect(supported(s).activeCellIds).toEqual([5, 6]);
  });
});

describe("bans and unavailable champions", () => {
  test("enemy bans stay hidden until the reveal", () => {
    let s = patchAction(rankedDraft(), 1, { completed: true, isInProgress: false, championId: 17 });
    s = patchAction(s, 5, { completed: true, isInProgress: false, championId: 0 });
    expect(supported(s).bans).toEqual([{ cellId: 1, championId: 17, isAlly: true }]);
  });

  test("revealed enemy bans appear as not ally", () => {
    const s = patchAction(rankedDraft(), 6, { completed: true, isInProgress: false, championId: 107 });
    expect(supported(s).bans).toEqual([{ cellId: 6, championId: 107, isAlly: false }]);
  });

  test("completed bans and picks are unavailable, hovers are not", () => {
    let s = patchAction(rankedDraft(), 1, { completed: true, championId: 17 });
    s = patchAction(s, 10, { completed: true, championId: 432 });
    s = patchAction(s, 2, { championId: 119 });
    expect(supported(s).unavailableChampionIds.sort((a, b) => a - b)).toEqual([17, 432]);
  });
});

describe("names", () => {
  test("only the local player is named, without the tag", () => {
    const cs = supported(rankedDraft({ local: 2 }));
    expect(cs.myTeam.map((p) => p.name)).toEqual([null, null, "Me", null, null]);
  });

  test("enemy names are never sent, even when the client shows them", () => {
    const s = patchPlayer(rankedDraft(), 5, { nameVisibilityType: "UNHIDDEN", gameName: "Enemy", tagLine: "X" });
    expect(supported(s).theirTeam[0]?.name).toBeNull();
  });
});

describe("supported modes", () => {
  test.each([400, 420, 440, 3110])("queue %i is a draft queue", (queueId) => {
    expect(translateChampSelect(rankedDraft({ queueId }))?.supported).toBe(true);
  });

  test.each([430, 450, 0])("queue %i is unsupported", (queueId) => {
    expect(translateChampSelect(rankedDraft({ queueId }))).toEqual({ supported: false, queueId });
  });

  test("blind pick is unsupported", () => {
    expect(translateChampSelect(blindPick())).toEqual({ supported: false, queueId: 430 });
  });
});

describe("timer", () => {
  test.each([
    ["PLANNING", "planning"],
    ["BAN_PICK", "banPick"],
    ["FINALIZATION", "finalization"],
    ["GAME_STARTING", "gameStarting"],
    ["", "unknown"],
    ["SOMETHING_NEW", "unknown"],
  ])("maps %s", (raw, expected) => {
    expect(supported(withTimer(rankedDraft(), raw, 1000)).phase).toBe(expected as never);
  });

  test("a negative time left is clamped to zero", () => {
    expect(supported(withTimer(rankedDraft(), "BAN_PICK", -50)).msLeft).toBe(0);
  });
});

describe("pickLocked", () => {
  test("is true only for a player whose pick action is completed", () => {
    const s = patchAction(rankedDraft(), 13, { completed: true, isInProgress: false, championId: 54 });
    const cs = supported(s);
    expect(cs.myTeam.map((p) => [p.cellId, p.pickLocked])).toEqual([[0, false], [1, true], [2, false], [3, false], [4, false]]);
  });

  test("a preset championId alone does not lock", () => {
    expect(supported(patchPlayer(rankedDraft(), 3, { championId: 99 })).myTeam[3]!.pickLocked).toBe(false);
  });
});

describe("draft order", () => {
  test("each group of pick actions is one turn; bans and other actions are not turns", () => {
    const s = rankedDraft();
    const turns = supported(s).pickTurns;
    expect(turns.flat().sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(turns.map((t) => t.length)).toEqual([1, 2, 2, 2, 2, 1]);
  });
});

describe("swaps", () => {
  test("states are mapped, unknown ones are invalid, malformed entries skipped", () => {
    let s = withSwaps(rankedDraft(), "trades", [
      { id: 0, cellId: 1, state: "AVAILABLE" },
      { id: 1, cellId: 3, state: "RECEIVED" },
      { id: 2, cellId: 4, state: "WHATEVER" },
    ]);
    (s.trades as unknown[]).push({ id: "x" }, null);
    const cs = supported(s);
    expect(cs.trades).toEqual([
      { id: 0, cellId: 1, state: "available" },
      { id: 1, cellId: 3, state: "received" },
      { id: 2, cellId: 4, state: "invalid" },
    ]);
    expect(cs.pickOrderSwaps).toEqual([]);
  });

  test("position swaps are read into their own list", () => {
    const cs = supported(withSwaps(rankedDraft(), "positionSwaps", [{ id: 4, cellId: 1, state: "BUSY" }]));
    expect(cs.positionSwaps).toEqual([{ id: 4, cellId: 1, state: "busy" }]);
    expect(cs.trades).toEqual([]);
  });

  test("a session without swap fields has none", () => {
    const s = rankedDraft() as Record<string, unknown>;
    delete s.trades;
    delete s.pickOrderSwaps;
    delete s.positionSwaps;
    expect(supported(s as never).trades).toEqual([]);
    expect(supported(s as never).positionSwaps).toEqual([]);
  });
});

describe("defensive parsing", () => {
  test("unknown action types are dropped", () => {
    const s = rankedDraft();
    s.actions.push([{ id: 200, actorCellId: 2, type: "trade_offer", championId: 0, isInProgress: true, completed: false, isAllyAction: true }]);
    expect(supported(s).myActions.map((a) => a.actionId)).toEqual([2, 14]);
  });

  test("a malformed action is skipped, not fatal", () => {
    const s = rankedDraft() as unknown as { actions: unknown[][] };
    s.actions.push([{ id: "x" }, null, 7]);
    expect(supported(s).myActions).toHaveLength(2);
  });

  test("a malformed player is skipped", () => {
    const s = rankedDraft() as unknown as { myTeam: unknown[] };
    s.myTeam.push({ cellId: "nope" });
    expect(supported(s).myTeam).toHaveLength(5);
  });

  test.each([null, undefined, "x", 3, {}, { localPlayerCellId: "a" }])("garbage %p returns null", (raw) => {
    expect(translateChampSelect(raw)).toBeNull();
  });

  test("a session without actions still translates", () => {
    const s = { localPlayerCellId: 0, queueId: 420 };
    expect(supported(s).myActions).toEqual([]);
  });
});

describe("what a player is hovering", () => {
  const mine = (s: unknown) => supported(s).myTeam.find((p) => p.cellId === 2)!.pickIntent;
  const declared = () => patchPlayer(rankedDraft(), 2, { championPickIntent: 17 });

  test("the pick action wins over an older declared intent, in my turn and before it", () => {
    expect(mine(patchAction(declared(), 14, { championId: 432, isInProgress: true }))).toBe(432);
    expect(mine(patchAction(declared(), 14, { championId: 432 }))).toBe(432);
  });

  test("the declared intent shows while the pick action has no champion", () => {
    expect(mine(declared())).toBe(17);
  });
});

describe("an old timer", () => {
  // the first pick frame of a recorded ranked draft, which repeats the timer from the start of the ban reveal
  const sentAt = 1797604962736;
  const frame = (timer: Record<string, unknown> = {}) => ({
    ...rankedDraft(),
    timer: { phase: "BAN_PICK", adjustedTimeLeftInPhase: 31400, totalTimeInPhase: 31400, internalNowInEpochMs: sentAt, ...timer },
  });
  const msLeft = (raw: unknown, now: number) => parseSession(raw, now)?.timer.msLeft;

  test("is brought up to now", () => {
    expect(msLeft(frame(), sentAt + 6420)).toBe(24980);
  });
  test("is left alone when its timestamp is missing, broken, ahead of the clock or older than the phase", () => {
    expect(msLeft(frame({ internalNowInEpochMs: undefined }), sentAt)).toBe(31400);
    expect(msLeft(frame({ internalNowInEpochMs: "x" }), sentAt)).toBe(31400);
    expect(msLeft(frame(), sentAt - 5000)).toBe(31400);
    expect(msLeft(frame(), sentAt + 60_000)).toBe(31400);
  });
});
