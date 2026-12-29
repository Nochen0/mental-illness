import { describe, expect, test } from "bun:test";
import { applyEvent, initialState, type AgentState, type StateEvent } from "@mental-illness/protocol";
import { translateChampSelect } from "../src/lcu/translate";
import { diffState } from "../src/state/diff";
import { patchAction, patchPlayer, rankedDraft, withSwaps, withTimer, type RawSession } from "./sessions";

const inSelect = (raw: RawSession): AgentState => ({
  ...initialState,
  lcu: "connected",
  phase: "ChampSelect",
  queueId: 420,
  champSelect: translateChampSelect(raw),
});

const names = (events: StateEvent[]) => events.map((e) => e.name);

describe("diffState", () => {
  test("no change means no events", () => {
    const s = inSelect(rankedDraft());
    expect(diffState(s, s)).toEqual([]);
  });

  test("the loading screen ending sends only a game event", () => {
    const a: AgentState = { ...initialState, lcu: "connected", phase: "InProgress", game: "loading" };
    expect(diffState(a, { ...a, game: "running" })).toEqual([{ name: "game", game: "running" }]);
  });

  test("a timer tick sends only a timer event", () => {
    const a = inSelect(rankedDraft());
    const b = inSelect(withTimer(rankedDraft(), "BAN_PICK", 24000));
    expect(names(diffState(a, b))).toEqual(["timer"]);
  });

  test("hovering a ban sends only my actions", () => {
    const a = inSelect(rankedDraft());
    const b = inSelect(patchAction(rankedDraft(), 2, { championId: 119 }));
    expect(names(diffState(a, b))).toEqual(["myActions"]);
  });

  test("a swap changing state sends only a swaps event, and it round-trips", () => {
    const a = inSelect(withSwaps(rankedDraft(), "pickOrderSwaps", [{ id: 0, cellId: 1, state: "AVAILABLE" }]));
    const b = inSelect(withSwaps(rankedDraft(), "pickOrderSwaps", [{ id: 0, cellId: 1, state: "SENT" }]));
    const events = diffState(a, b);
    expect(names(events)).toEqual(["swaps"]);
    expect(events.reduce(applyEvent, a)).toEqual(b);
  });

  test("a position swap changing state sends a swaps event, and it round-trips", () => {
    const a = inSelect(withSwaps(rankedDraft(), "positionSwaps", [{ id: 0, cellId: 1, state: "AVAILABLE" }]));
    const b = inSelect(withSwaps(rankedDraft(), "positionSwaps", [{ id: 0, cellId: 1, state: "SENT" }]));
    const events = diffState(a, b);
    expect(names(events)).toEqual(["swaps"]);
    expect(events.reduce(applyEvent, a)).toEqual(b);
  });

  test("a teammate hover sends one player event", () => {
    const a = inSelect(rankedDraft());
    const b = inSelect(patchPlayer(rankedDraft(), 3, { championPickIntent: 38 }));
    const events = diffState(a, b);
    expect(names(events)).toEqual(["player"]);
    expect(events[0]).toMatchObject({ side: "my", player: { cellId: 3, pickIntent: 38 } });
  });

  test("locking my ban moves the turn, so it is one full replacement", () => {
    const a = inSelect(rankedDraft());
    const b = inSelect(patchAction(rankedDraft(), 2, { completed: true, isInProgress: false, championId: 119 }));
    expect(names(diffState(a, b))).toEqual(["champSelect"]);
  });

  test("a turn change is one event, so no phone sees a half-applied turn", () => {
    const enemyTurn = patchAction(rankedDraft(), 11, { isInProgress: true });
    const myTurn = withTimer(patchAction(patchAction(enemyTurn, 11, { isInProgress: false, completed: true, championId: 59 }), 14, { isInProgress: true }), "BAN_PICK", 25000);
    expect(names(diffState(inSelect(enemyTurn), inSelect(myTurn)))).toEqual(["champSelect"]);
  });

  test("champ select starting and ending are full replacements", () => {
    const idle: AgentState = { ...initialState, lcu: "connected", phase: "ReadyCheck" };
    const started = inSelect(rankedDraft());
    expect(names(diffState(idle, started))).toContain("champSelect");
    expect(names(diffState(started, idle))).toContain("champSelect");
  });

  test("a different local cell is a full replacement", () => {
    const events = diffState(inSelect(rankedDraft({ local: 2 })), inSelect(rankedDraft({ local: 3 })));
    expect(names(events)).toEqual(["champSelect"]);
  });

  test("a switch to an unsupported queue is a full replacement", () => {
    const events = diffState(inSelect(rankedDraft()), inSelect(rankedDraft({ queueId: 450 })));
    expect(names(events)).toContain("champSelect");
  });

  test("a ban that shows up without a turn change, out of cell order, stays incremental", () => {
    const base = patchAction(patchAction(rankedDraft(), 2, { completed: true, isInProgress: false, championId: 119 }), 1, { isInProgress: false });
    const first = inSelect(base);
    const second = inSelect(patchAction(base, 1, { completed: true, championId: 17 }));
    const events = diffState(first, second);
    expect(names(events)).not.toContain("champSelect");
    expect(events.find((e) => e.name === "bansAdded")).toMatchObject({ bans: [{ cellId: 1, championId: 17 }] });
    expect(events.reduce(applyEvent, first)).toEqual(second);
  });

  test("removed bans fall back to a full replacement", () => {
    const withBan = inSelect(patchAction(rankedDraft(), 1, { completed: true, championId: 17 }));
    const without = inSelect(rankedDraft());
    expect(names(diffState(withBan, without))).toEqual(["champSelect"]);
  });
});

describe("diff then apply reproduces the next state", () => {
  // each step is a state the agent would see in a draft; applying diff(a, b) to a must give b
  const steps: AgentState[] = [];
  let s = rankedDraft();
  const push = (raw: RawSession) => {
    s = raw;
    steps.push(inSelect(raw));
  };
  steps.push({ ...initialState });
  steps.push({ ...initialState, lcu: "connected", phase: "Lobby", queueId: 420 });
  steps.push({ ...initialState, lcu: "connected", phase: "Matchmaking", queueId: 420 });
  steps.push({
    ...initialState,
    lcu: "connected",
    phase: "ReadyCheck",
    queueId: 420,
    readyCheck: { state: "inProgress", playerResponse: "none", secondsElapsed: 2, canAccept: true },
  });
  push(withTimer(rankedDraft(), "PLANNING", 12000));
  push(patchPlayer(s, 0, { championPickIntent: 84 }));
  push(withTimer(s, "BAN_PICK", 25000));
  push(patchAction(s, 2, { championId: 119 }));
  push(patchAction(s, 2, { completed: true, isInProgress: false }));
  push(patchAction(s, 1, { completed: true, isInProgress: false, championId: 17 }));
  push(patchAction(s, 0, { completed: true, isInProgress: false, championId: 91 }));
  for (const id of [3, 4, 5, 6, 7, 8, 9]) push(patchAction(s, id, { completed: true, isInProgress: false, championId: 100 + id }));
  push(patchAction(s, 102, { isInProgress: true }));
  push(patchAction(s, 102, { isInProgress: false, completed: true }));
  push(patchAction(s, 10, { isInProgress: true }));
  push(patchAction(s, 10, { isInProgress: false, completed: true, championId: 432 }));
  push(patchPlayer(s, 0, { championId: 432, championPickIntent: 0 }));
  push(patchPlayer(s, 5, { championId: 804 }));
  push(patchPlayer(s, 2, { spell2Id: 7 }));
  push(withTimer(s, "FINALIZATION", 30000));
  steps.push({ ...initialState, lcu: "connected", phase: "InProgress", queueId: 420 });
  steps.push({ ...initialState });

  test("the whole scripted draft round-trips", () => {
    for (let i = 1; i < steps.length; i++) {
      const prev = steps[i - 1] as AgentState;
      const next = steps[i] as AgentState;
      const rebuilt = diffState(prev, next).reduce(applyEvent, prev);
      expect(rebuilt).toEqual(next);
    }
  });

  test("most steps need fewer events than a full replacement", () => {
    const counts = steps.slice(1).map((next, i) => diffState(steps[i] as AgentState, next).length);
    expect(Math.max(...counts)).toBeLessThanOrEqual(5);
  });
});
