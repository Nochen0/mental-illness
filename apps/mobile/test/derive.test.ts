import { describe, expect, test } from "bun:test";
import { CREATABLE_QUEUES } from "@mental-illness/protocol";
import type { Lobby, MyAction, Player, SupportedChampSelect } from "@mental-illness/protocol";
import { banSlots, canSelect, countdownOf, decodeBannedIds, encodeBannedIds, lockedPickId, decodeHoverMarks, encodeHoverMarks, focusOf, formatClock, incomingSwap, swapById, swapTagOf, swapWith, isMyTurn, listKind, phaseLabel, playerLabel, lobbyTitle, PRIMARY_ROLES, pickRole, queueSections, queueName, ROLES, readyCheckLeft, startBlocker, withoutNonChampions } from "../src/champSelect/derive";

const cs = (over: Partial<SupportedChampSelect>): SupportedChampSelect => ({
  supported: true, localCellId: 0, phase: "banPick", msLeft: 20000, totalMs: 30000, myTeam: [], theirTeam: [],
  myActions: [], activeCellIds: [], bans: [], unavailableChampionIds: [], bansBlockTeammateHovers: false, trades: [], pickOrderSwaps: [], ...over,
});
const action = (type: "ban" | "pick", status: MyAction["status"]): MyAction => ({ actionId: 1, type, championId: 0, status });
const player = (over: Partial<Player>): Player => ({ cellId: 1, name: null, championId: 0, pickIntent: 0, banHover: 0, pickLocked: false, position: "", spell1Id: 0, spell2Id: 0, isLocal: false, ...over });

describe("focusOf", () => {
  test("my in-progress ban and pick", () => {
    expect(focusOf(cs({ myActions: [action("ban", "inProgress")] })).kind).toBe("myBan");
    expect(focusOf(cs({ myActions: [action("pick", "inProgress")] })).kind).toBe("myPick");
  });
  test("simultaneous bans I already locked mean waiting for others", () => {
    const f = focusOf(cs({ myActions: [action("ban", "completed")], activeCellIds: [1, 2, 3, 5] }));
    expect(f.kind).toBe("waitBans");
    expect(isMyTurn(f)).toBe(false);
    expect(phaseLabel(f)).toBe("Ban phase");
    expect(listKind(f)).toBe("bannable");
  });
  test("after my ban is locked, my pending pick can already hover from the pick list", () => {
    const f = focusOf(cs({ myActions: [action("ban", "completed"), { ...action("pick", "pending"), actionId: 2 }], activeCellIds: [1, 2, 3, 5] }));
    expect(f).toMatchObject({ kind: "waitBans", action: { type: "pick" } });
    expect(canSelect(f)).toBe(true);
    expect(isMyTurn(f)).toBe(false);
    expect(listKind(f)).toBe("pickable");
  });
  test("after the ban reveal, active cells are a pick turn (a pair of enemy picks counts too)", () => {
    const team = (cells: number[]) => cells.map((cellId) => player({ cellId }));
    const revealed = [{ cellId: 5, championId: 11, isAlly: false }];
    const base = { myTeam: team([0, 1, 2, 3, 4]), theirTeam: team([5, 6, 7, 8, 9]), bans: revealed, myActions: [action("ban", "completed"), action("pick", "pending")] };
    expect(focusOf(cs({ ...base, activeCellIds: [2] }))).toMatchObject({ kind: "waitPick", cellIds: [2] });
    const pair = focusOf(cs({ ...base, activeCellIds: [5, 6] }));
    expect(pair).toMatchObject({ kind: "waitPick", cellIds: [5, 6] });
    expect(phaseLabel(pair)).toBe("Pick phase");
    expect(listKind(pair)).toBe("pickable");
  });
  test("before the reveal, an enemy-only active set is still the ban phase", () => {
    const team = (cells: number[]) => cells.map((cellId) => player({ cellId }));
    const f = focusOf(cs({ myTeam: team([0, 1, 2, 3, 4]), theirTeam: team([5, 6, 7, 8, 9]), myActions: [action("ban", "completed")], activeCellIds: [7, 8] }));
    expect(f.kind).toBe("waitBans");
  });
  test("a queue without bans goes straight to picks", () => {
    expect(focusOf(cs({ myActions: [action("pick", "pending")], activeCellIds: [0] }))).toMatchObject({ kind: "waitPick", cellIds: [0] });
  });
  test("waiting on others, my pending pick can still hover", () => {
    const f = focusOf(cs({ myActions: [action("pick", "pending")], activeCellIds: [3] }));
    expect(f).toMatchObject({ kind: "waitPick", action: { type: "pick" } });
    expect(canSelect(f)).toBe(true);
    expect(canSelect(focusOf(cs({ myActions: [], activeCellIds: [3] })))).toBe(false);
  });
  test("planning is the declare-intent phase, even though the client reports my ban in progress", () => {
    const f = focusOf(cs({ phase: "planning", myActions: [action("ban", "inProgress"), { ...action("pick", "pending"), actionId: 2 }] }));
    expect(f).toMatchObject({ kind: "intent", action: { actionId: 2, type: "pick" } });
    expect(isMyTurn(f)).toBe(false);
    expect(canSelect(f)).toBe(true);
    expect(phaseLabel(f)).toBe("Declare intent");
    expect(listKind(f)).toBe("pickable");
  });
  test("once bans open, my ban is a ban turn again and intent is gone", () => {
    const f = focusOf(cs({ phase: "banPick", myActions: [action("ban", "inProgress"), { ...action("pick", "pending"), actionId: 2 }] }));
    expect(f.kind).toBe("myBan");
    expect(canSelect(f)).toBe(true);
    expect(canSelect(focusOf(cs({ myActions: [action("ban", "completed")], activeCellIds: [1, 2] })))).toBe(false);
  });
  test("other phases and nobody active", () => {
    expect(focusOf(cs({ phase: "planning" }))).toEqual({ kind: "other", label: "Planning" });
    expect(focusOf(cs({ phase: "finalization" }))).toEqual({ kind: "other", label: "Final picks" });
    expect(focusOf(cs({}))).toEqual({ kind: "other", label: "Champ select" });
  });
});

describe("banned ids", () => {
  test("encodes completed bans of both teams, skipping empty ones, and decodes them back", () => {
    const bans = [{ cellId: 0, championId: 55, isAlly: true }, { cellId: 1, championId: 0, isAlly: true }, { cellId: 5, championId: 11, isAlly: false }];
    const key = encodeBannedIds(cs({ bans }));
    expect(key).toBe("55,11");
    expect([...decodeBannedIds(key)]).toEqual([55, 11]);
    expect(decodeBannedIds("").size).toBe(0);
  });
});

describe("countdownOf", () => {
  test("every phase is shortened by a second, and never goes below zero", () => {
    expect(countdownOf(cs({ phase: "planning", msLeft: 12000, totalMs: 12000 }))).toEqual({ msLeft: 11000, totalMs: 11000 });
    expect(countdownOf(cs({ phase: "banPick", msLeft: 25000, totalMs: 25000 }))).toEqual({ msLeft: 24000, totalMs: 24000 });
    expect(countdownOf(cs({ phase: "banPick", msLeft: 400, totalMs: 25000 }))).toEqual({ msLeft: 0, totalMs: 24000 });
  });
});

describe("lockedPickId", () => {
  test("is my champion once my pick is completed, in any phase after", () => {
    const done = { ...action("pick", "completed"), championId: 236 };
    expect(lockedPickId(cs({ myActions: [action("ban", "completed"), done] }))).toBe(236);
    expect(lockedPickId(cs({ phase: "finalization", myActions: [done] }))).toBe(236);
  });
  test("is null while my pick is pending, in progress, or when nothing is known", () => {
    expect(lockedPickId(cs({ myActions: [action("pick", "pending")] }))).toBeNull();
    expect(lockedPickId(cs({ myActions: [action("pick", "inProgress")] }))).toBeNull();
    expect(lockedPickId(cs({ myActions: [{ ...action("ban", "completed"), championId: 55 }] }))).toBeNull();
    expect(lockedPickId(cs({ myActions: [action("pick", "completed")] }))).toBeNull();
  });
});

describe("teammate hover marks", () => {
  test("encodes teammates' hovers with their role and decodes them back", () => {
    const state = cs({ myTeam: [player({ cellId: 0, isLocal: true, pickIntent: 9 }), player({ cellId: 1, pickIntent: 150, position: "jungle" }), player({ cellId: 2, pickIntent: 0 }), player({ cellId: 3, pickIntent: 82, position: "" })] });
    const key = encodeHoverMarks(state);
    expect(key).toBe("150:jungle,82:");
    expect([...decodeHoverMarks(key)]).toEqual([[150, "jungle"], [82, ""]]);
    expect(decodeHoverMarks("").size).toBe(0);
  });
});

describe("labels", () => {
  test("players: own name, role for teammates, numbers for enemies", () => {
    expect(playerLabel(player({ name: "Enes", isLocal: true }), 0, true)).toBe("Enes");
    expect(playerLabel(player({ isLocal: true }), 0, true)).toBe("You");
    expect(playerLabel(player({ position: "middle" }), 2, true)).toBe("Mid");
    expect(playerLabel(player({ position: "" }), 3, true)).toBe("Teammate 4");
    expect(playerLabel(player({}), 1, false)).toBe("Enemy 2");
  });
  test("queue names, ready check seconds, clock", () => {
    expect(queueName(420)).toBe("Ranked Solo/Duo");
    expect(queueName(999)).toBe("Queue 999");
    expect(queueName(null)).toBe("Queue");
    expect(readyCheckLeft(3.4)).toBe(9);
    expect(readyCheckLeft(40)).toBe(0);
    expect(formatClock(65)).toBe("1:05");
    expect(formatClock(-3)).toBe("0:00");
  });
});

describe("banSlots", () => {
  test("bans land in their cell's slot, enemy bans stay hidden until revealed", () => {
    const team = (cells: number[]) => cells.map((cellId) => player({ cellId }));
    const slots = banSlots(
      cs({
        localCellId: 2,
        myTeam: team([0, 1, 2, 3, 4]),
        theirTeam: team([5, 6, 7, 8, 9]),
        bans: [
          { cellId: 3, championId: 238, isAlly: true },
          { cellId: 0, championId: 157, isAlly: true },
        ],
      }),
    );
    expect(slots.ally).toEqual([157, null, null, 238, null]);
    expect(slots.enemy).toEqual([null, null, null, null, null]);
    expect(slots.mySlot).toBe(2);
  });
});

describe("withoutNonChampions", () => {
  const known = (id: number) => id === 266 || id === 6001;
  test("drops ids above the champion range that Data Dragon does not know", () => {
    expect(withoutNonChampions([266, 6001, 6002, 7000], (id) => id === 266)).toEqual([266]);
  });
  test("keeps an unknown id in the champion range, as a champion newer than our data", () => {
    expect(withoutNonChampions([266, 950], known)).toEqual([266, 950]);
  });
  test("keeps a high id that is known", () => {
    expect(withoutNonChampions([6001, 6002], known)).toEqual([6001]);
  });
});


describe("lobby text", () => {
  const lobby: Lobby = { queueId: 420, gameMode: "CLASSIC", mapId: 11, isCustom: false, draft: true, members: [], maxMembers: 2, isLeader: true, canStart: true, positions: null };
  test("titles by queue, then by mode, then raw", () => {
    expect(lobbyTitle(lobby)).toBe("Ranked Solo/Duo");
    expect(lobbyTitle({ ...lobby, queueId: 450, gameMode: "ARAM" })).toBe("ARAM");
    expect(lobbyTitle({ ...lobby, queueId: 1750, gameMode: "CHERRY" })).toBe("Arena");
    expect(lobbyTitle({ ...lobby, queueId: 9999, gameMode: "STRAWBERRY" })).toBe("Strawberry");
    expect(lobbyTitle({ ...lobby, queueId: null, gameMode: "" })).toBe("Lobby");
    expect(lobbyTitle({ ...lobby, queueId: 5, isCustom: true })).toBe("Custom Game");
  });
  test("swiftplay and normal blind have titles but cannot be created", () => {
    expect(lobbyTitle({ ...lobby, queueId: 480, gameMode: "SWIFTPLAY" })).toBe("Swiftplay");
    expect(CREATABLE_QUEUES.map((q) => q.queueId)).not.toContain(480);
    expect(CREATABLE_QUEUES.map((q) => q.queueId)).not.toContain(430);
    expect(lobbyTitle({ ...lobby, queueId: 430 })).toBe("Normal Blind");
  });
  test("what blocks starting", () => {
    expect(startBlocker(lobby)).toBeNull();
    expect(startBlocker({ ...lobby, isLeader: false })).toContain("leader");
    expect(startBlocker({ ...lobby, canStart: false })).toContain("can't start");
    expect(startBlocker({ ...lobby, isCustom: true })).toContain("custom");
  });
});

describe("pickRole", () => {
  test("sets each slot", () => {
    expect(pickRole([null, null], 0, "top")).toEqual(["top", null]);
    expect(pickRole(["top", null], 1, "middle")).toEqual(["top", "middle"]);
  });
  test("the same lane swaps instead of doubling", () => {
    expect(pickRole(["top", "middle"], 0, "middle")).toEqual(["middle", "top"]);
    expect(pickRole(["top", "middle"], 1, "top")).toEqual(["top", "middle"]);
  });
  test("fill is only a second choice, and changing the first keeps it", () => {
    expect(pickRole(["top", "middle"], 1, "fill")).toEqual(["top", "fill"]);
    expect(pickRole(["top", "fill"], 0, "jungle")).toEqual(["jungle", "fill"]);
    expect(pickRole(["top", "middle"], 0, "fill")).toEqual(["top", "middle"]);
    expect(pickRole([null, null], 0, "fill")).toEqual([null, null]);
  });
  test("the primary menu has no fill, the secondary has", () => {
    expect(PRIMARY_ROLES).not.toContain("fill");
    expect(ROLES).toContain("fill");
  });
});

describe("queueSections", () => {
  const all = CREATABLE_QUEUES.map((q) => q.queueId);
  test("groups into Summoner's Rift, ARAM and Arena", () => {
    expect(queueSections(all).map((s) => [s.title, s.queues.map((q) => q.queueId)])).toEqual([
      ["Summoner's Rift", [420, 440, 400]],
      ["ARAM", [450, 2400]],
      ["Arena", [1750]],
    ]);
  });
  test("leaves out modes that are not enabled, and sections left empty", () => {
    expect(queueSections([420, 2400]).map((s) => [s.title, s.queues.map((q) => q.queueId)])).toEqual([
      ["Summoner's Rift", [420]],
      ["ARAM", [2400]],
    ]);
    expect(queueSections([])).toEqual([]);
  });
});

describe("banSlots hovers", () => {
  test("a teammate's ban hover fills their empty slot as a hover, a locked ban wins", () => {
    const myTeam = [player({ cellId: 0, isLocal: true }), player({ cellId: 1, banHover: 22 }), player({ cellId: 2, banHover: 33 })];
    const slots = banSlots(cs({ myTeam, bans: [{ cellId: 2, championId: 44, isAlly: true }] }));
    expect(slots.ally.slice(0, 3)).toEqual([null, null, 44]);
    expect(slots.allyHover.slice(0, 3)).toEqual([null, 22, null]);
  });
});

describe("swaps", () => {
  const team = [1, 2, 3, 4].map((cellId) => player({ cellId }));
  const early = { myTeam: team, myActions: [action("pick", "pending")] };
  const swapCs = cs({
    ...early,
    trades: [{ id: 0, cellId: 1, state: "invalid" }, { id: 1, cellId: 3, state: "available" }],
    pickOrderSwaps: [{ id: 0, cellId: 1, state: "available" }, { id: 1, cellId: 3, state: "received" }, { id: 2, cellId: 4, state: "sent" }],
  });

  test("swapWith offers an available or sent swap, a pick-order swap before a trade", () => {
    expect(swapWith(swapCs, 1)).toEqual({ kind: "pickOrder", swap: { id: 0, cellId: 1, state: "available" } });
    const both = cs({ ...early, trades: [{ id: 5, cellId: 2, state: "available" }], pickOrderSwaps: [{ id: 6, cellId: 2, state: "available" }] });
    expect(swapWith(both, 2)?.kind).toBe("pickOrder");
    expect(swapWith(cs({ ...early, trades: both.trades }), 2)?.kind).toBe("trade");
    expect(swapWith(swapCs, 4)?.swap.state).toBe("sent");
    expect(swapWith(swapCs, 9)).toBeNull();
  });

  test("incomingSwap finds the offer waiting for my answer", () => {
    expect(incomingSwap(swapCs)).toEqual({ kind: "pickOrder", swap: { id: 1, cellId: 3, state: "received" } });
    expect(incomingSwap(cs({}))).toBeNull();
  });

  test("swapById keeps naming the tapped kind and drops out once the swap closes", () => {
    const open = cs({ ...early, trades: [{ id: 0, cellId: 1, state: "invalid" }], pickOrderSwaps: [{ id: 0, cellId: 1, state: "available" }] });
    expect(swapById(open, "pickOrder", 0)?.kind).toBe("pickOrder");
    expect(swapById(open, "trade", 0)).toBeNull();
    const closed = cs({ ...early, trades: [{ id: 0, cellId: 1, state: "available" }], pickOrderSwaps: [{ id: 0, cellId: 1, state: "invalid" }] });
    expect(swapById(closed, "pickOrder", 0)).toBeNull();
  });

  test("the tag names the kind, or says sent", () => {
    expect(swapTagOf({ kind: "pickOrder", swap: { id: 0, cellId: 1, state: "available" } })).toBe("ORDER");
    expect(swapTagOf({ kind: "trade", swap: { id: 0, cellId: 1, state: "available" } })).toBe("TRADE");
    expect(swapTagOf({ kind: "trade", swap: { id: 0, cellId: 1, state: "sent" } })).toBe("SENT");
  });

  test("a pick-order swap is not offered once I or the teammate has picked, but still is while either of us is mid-turn", () => {
    const offer = { pickOrderSwaps: [{ id: 0, cellId: 1, state: "available" as const }] };
    expect(swapWith(cs({ ...early, ...offer }), 1)?.kind).toBe("pickOrder");
    expect(swapWith(cs({ ...early, ...offer, myTeam: [player({ cellId: 1, championId: 54, pickLocked: true })] }), 1)).toBeNull();
    expect(swapWith(cs({ ...early, ...offer, activeCellIds: [1] }), 1)?.kind).toBe("pickOrder");
    expect(swapWith(cs({ ...early, ...offer, myActions: [action("pick", "inProgress")] }), 1)?.kind).toBe("pickOrder");
    expect(swapWith(cs({ ...early, ...offer, myActions: [action("pick", "completed")] }), 1)).toBeNull();
    expect(swapWith(cs({ ...early, ...offer, phase: "finalization" }), 1)).toBeNull();
  });

  test("a preset champion without a locked pick does not hide the swap", () => {
    const offer = { pickOrderSwaps: [{ id: 0, cellId: 1, state: "available" as const }] };
    expect(swapWith(cs({ ...early, ...offer, myTeam: [player({ cellId: 1, championId: 54 })] }), 1)?.kind).toBe("pickOrder");
  });

  test("a trade follows the client's state alone, a picked teammate included", () => {
    const trade = { trades: [{ id: 0, cellId: 1, state: "available" as const }] };
    const picked = { myTeam: [player({ cellId: 1, championId: 54, pickLocked: true })], myActions: [action("pick", "completed")] };
    expect(swapWith(cs({ ...picked, ...trade }), 1)?.kind).toBe("trade");
  });

  test("a swap I already sent can still be cancelled", () => {
    const sent = { pickOrderSwaps: [{ id: 0, cellId: 1, state: "sent" as const }] };
    expect(swapWith(cs({ myTeam: [player({ cellId: 1, championId: 54, pickLocked: true })], ...sent }), 1)?.swap.state).toBe("sent");
  });
});
