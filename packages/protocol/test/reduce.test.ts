import { describe, expect, test } from "bun:test";
import { AgentState, applyEvent, AUTO_ACCEPT_MAX_DELAY, autoAcceptTarget, initialState, PcPrefs, type Player, type SupportedChampSelect } from "../src";

const player = (cellId: number, over: Partial<Player> = {}): Player => ({
  cellId,
  name: null,
  championId: 0,
  banHover: 0,
  pickLocked: false,
  pickIntent: 0,
  position: "",
  spell1Id: 4,
  spell2Id: 14,
  skinId: 0,
  isLocal: false,
  ...over,
});

const cs: SupportedChampSelect = {
  supported: true,
  localCellId: 2,
  phase: "banPick",
  msLeft: 30000,
  totalMs: 30000,
  myTeam: [player(0), player(1), player(2, { isLocal: true })],
  theirTeam: [player(5), player(6)],
  myActions: [{ actionId: 2, type: "ban", championId: 0, status: "inProgress" }],
  activeCellIds: [0, 1, 2, 5, 6],
  bans: [],
  unavailableChampionIds: [],
  bansBlockTeammateHovers: true,
  trades: [],
  pickOrderSwaps: [],
  positionSwaps: [],
  pickTurns: [],
};

const inSelect: AgentState = { ...initialState, lcu: "connected", phase: "ChampSelect", queueId: 420, champSelect: cs };

describe("applyEvent", () => {
  test("simple fields", () => {
    expect(applyEvent(initialState, { name: "lcu", lcu: "connected" }).lcu).toBe("connected");
    expect(applyEvent(initialState, { name: "phase", phase: "Lobby" }).phase).toBe("Lobby");
    expect(applyEvent(initialState, { name: "queue", queueId: 420 }).queueId).toBe(420);
  });

  test("champSelect replaces and clears", () => {
    const set = applyEvent(initialState, { name: "champSelect", champSelect: cs });
    expect(set.champSelect).toEqual(cs);
    expect(applyEvent(set, { name: "champSelect", champSelect: null }).champSelect).toBeNull();
  });

  test("timer updates only the timer fields", () => {
    const next = applyEvent(inSelect, { name: "timer", phase: "finalization", msLeft: 1000, totalMs: 30000 });
    expect(next.champSelect).toEqual({ ...cs, phase: "finalization", msLeft: 1000 });
  });

  test("player replaces by cell on the right side", () => {
    const next = applyEvent(inSelect, { name: "player", side: "their", player: player(5, { championId: 804 }) });
    const c = next.champSelect as SupportedChampSelect;
    expect(c.theirTeam[0]?.championId).toBe(804);
    expect(c.myTeam).toEqual(cs.myTeam);
  });

  test("player with an unknown cell is ignored", () => {
    expect(applyEvent(inSelect, { name: "player", side: "my", player: player(9) })).toEqual(inSelect);
  });

  test("bansAdded appends", () => {
    const a = applyEvent(inSelect, { name: "bansAdded", bans: [{ cellId: 0, championId: 91, isAlly: true }] });
    const b = applyEvent(a, { name: "bansAdded", bans: [{ cellId: 1, championId: 17, isAlly: true }] });
    expect((b.champSelect as SupportedChampSelect).bans.map((x) => x.championId)).toEqual([91, 17]);
  });

  test("bansAdded keeps bans sorted by cell", () => {
    const a = applyEvent(inSelect, { name: "bansAdded", bans: [{ cellId: 2, championId: 119, isAlly: true }] });
    const b = applyEvent(a, { name: "bansAdded", bans: [{ cellId: 1, championId: 17, isAlly: true }] });
    expect((b.champSelect as SupportedChampSelect).bans.map((x) => x.cellId)).toEqual([1, 2]);
  });

  test("swaps replaces both lists", () => {
    const trades = [{ id: 0, cellId: 1, state: "sent" as const }];
    const next = applyEvent(inSelect, { name: "swaps", trades, pickOrderSwaps: [], positionSwaps: trades });
    expect(next.champSelect).toMatchObject({ trades, pickOrderSwaps: [], positionSwaps: trades });
  });

  test("champ select events are ignored without a supported champ select", () => {
    const ev = { name: "timer", phase: "banPick", msLeft: 1, totalMs: 2 } as const;
    expect(applyEvent(initialState, ev)).toEqual(initialState);
    const unsupported: AgentState = { ...initialState, champSelect: { supported: false, queueId: 450 } };
    expect(applyEvent(unsupported, ev)).toEqual(unsupported);
  });

  test("does not mutate the input state", () => {
    const frozen = structuredClone(inSelect);
    applyEvent(inSelect, { name: "unavailable", championIds: [1, 2] });
    expect(inSelect).toEqual(frozen);
  });
});

describe("prefs", () => {
  test("prefs and autoAccept events", () => {
    const prefs = { rev: 3, values: PcPrefs.parse({ autoAccept: { mode: "instant" } }) };
    const s1 = applyEvent(initialState, { name: "prefs", prefs });
    expect(s1.prefs).toEqual(prefs);
    expect(applyEvent(s1, { name: "autoAccept", at: 2 }).autoAcceptAt).toBe(2);
  });
  test("older state without prefs still parses, and missing pref fields get defaults", () => {
    const { prefs: _, autoAcceptAt: __, ...old } = initialState;
    expect(AgentState.parse(old).prefs).toBeUndefined();
    expect(PcPrefs.parse({})).toEqual({ autoAccept: { mode: "off", delaySeconds: 3, delayedAcknowledged: false } });
  });
  test("autoAcceptTarget is clamped and needs acknowledgement for delayed", () => {
    expect(autoAcceptTarget({ mode: "off", delaySeconds: 3, delayedAcknowledged: true })).toBeNull();
    expect(autoAcceptTarget({ mode: "instant", delaySeconds: 3, delayedAcknowledged: false })).toBe(0);
    expect(autoAcceptTarget({ mode: "delayed", delaySeconds: 3, delayedAcknowledged: false })).toBeNull();
    expect(autoAcceptTarget({ mode: "delayed", delaySeconds: 99, delayedAcknowledged: true })).toBe(AUTO_ACCEPT_MAX_DELAY);
  });
});
