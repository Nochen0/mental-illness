import { describe, expect, test } from "bun:test";
import { CREATABLE_QUEUES } from "@mental-illness/protocol";
import type { Lobby, LobbyMember, MyAction, Player, SupportedChampSelect } from "@mental-illness/protocol";
import { banSlots, canSelect, countdownOf, draftModeOf, decodeBannedIds, encodeBannedIds, lockedPickId, decodeHoverMarks, encodeHoverMarks, focusOf, formatClock, incomingSwap, inviteIndex, inviteSummary, swapDiscOf, swapsWith, draftOrderOf, turnStateOf, isMyTurn, listKind, phaseLabel, playerLabel, leaderFirst, lobbyInfo, lobbyTitle, memberRank, pickRole, roleIssues, SECONDARY_ROLES, queueSections, queueName, ROLES, readyCheckLeft, startBlocker, withoutNonChampions } from "../src/champSelect/derive";

const cs = (over: Partial<SupportedChampSelect>): SupportedChampSelect => ({
  supported: true, localCellId: 0, phase: "banPick", msLeft: 20000, totalMs: 30000, myTeam: [], theirTeam: [],
  myActions: [], activeCellIds: [], bans: [], unavailableChampionIds: [], bansBlockTeammateHovers: false, trades: [], pickOrderSwaps: [], positionSwaps: [], pickTurns: [], ...over,
});
const action = (type: "ban" | "pick", status: MyAction["status"]): MyAction => ({ actionId: 1, type, championId: 0, status });
const player = (over: Partial<Player>): Player => ({ cellId: 1, name: null, championId: 0, pickIntent: 0, banHover: 0, pickLocked: false, position: "", spell1Id: 0, spell2Id: 0, skinId: 0, isLocal: false, ...over });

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
  test("my pick still hovers during the ban reveal, when nobody is active", () => {
    const f = focusOf(cs({ myActions: [action("ban", "completed"), { ...action("pick", "pending"), actionId: 2 }], activeCellIds: [] }));
    expect(f).toMatchObject({ kind: "banReveal", action: { actionId: 2 } });
    expect(phaseLabel(f)).toBe("Ban reveal");
    expect(draftModeOf(f)).toBe("ban");
    expect(canSelect(f)).toBe(true);
    expect(listKind(f)).toBe("pickable");
  });
  test("the ban reveal says who picks first", () => {
    const line = (over: Partial<SupportedChampSelect>) => {
      const f = focusOf(cs({ myActions: [action("ban", "completed"), action("pick", "pending")], myTeam: [player({ cellId: 0, position: "utility" }), player({ cellId: 1, isLocal: true, name: "Me" })], theirTeam: [player({ cellId: 5 }), player({ cellId: 6 })], localCellId: 1, ...over }));
      return f.kind === "banReveal" ? f.line : null;
    };
    expect(line({ pickTurns: [[0], [5, 6]] })).toBe("Support picks first");
    expect(line({ pickTurns: [[1], [5, 6]] })).toBe("You pick first");
    expect(line({ pickTurns: [[5], [0, 1]] })).toBe("Enemy 1 picks first");
    expect(line({ pickTurns: [[5, 6]] })).toBe("Enemy 1 and Enemy 2 pick first");
    expect(line({})).toBe("Picks start soon");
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
    expect(countdownOf(cs({ phase: "planning", msLeft: 12000, totalMs: 12000 }), { kind: "waitBans" })).toEqual({ msLeft: 11000, totalMs: 11000 });
    expect(countdownOf(cs({ phase: "banPick", msLeft: 25000, totalMs: 25000 }), { kind: "waitBans" })).toEqual({ msLeft: 24000, totalMs: 24000 });
    expect(countdownOf(cs({ phase: "banPick", msLeft: 400, totalMs: 25000 }), { kind: "waitBans" })).toEqual({ msLeft: 0, totalMs: 24000 });
  });
  test("the ban reveal counts down to the first pick, not to the end of it", () => {
    const reveal = { kind: "banReveal" as const, action: action("pick", "pending"), line: "" };
    expect(countdownOf(cs({ msLeft: 31400, totalMs: 31400 }), reveal)).toEqual({ msLeft: 5400, totalMs: 5400 });
    expect(countdownOf(cs({ msLeft: 25500, totalMs: 31400 }), reveal)).toEqual({ msLeft: 0, totalMs: 5400 });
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
  const lobby: Lobby = { queueId: 420, gameMode: "CLASSIC", mapId: 11, isCustom: false, draft: true, members: [], maxMembers: 2, isLeader: true, canStart: true, positions: null, canInvite: true, canKick: true, canToggleInvites: true, invited: [], largeSkillGap: false, rankGapTooLarge: false };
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
  test("the leader comes first, the rest keep their order", () => {
    const member = (name: string, isLeader = false): LobbyMember => ({ puuid: name, name, isLeader, ready: true, isLocal: false, positions: null, canInvite: false, ranks: null });
    const names = (members: LobbyMember[]) => leaderFirst({ ...lobby, members }).members.map((m) => m.name);
    expect(names([member("a"), member("b"), member("c", true), member("d")])).toEqual(["c", "a", "b", "d"]);
    expect(names([member("a"), member("b")])).toEqual(["a", "b"]);
  });
  test("the info line", () => {
    expect(lobbyInfo(lobby)).toBe("0/2 players");
    expect(lobbyInfo({ ...lobby, draft: false, isCustom: true })).toBe("0/2 players · Champ select on PC · Custom");
  });
  test("a member's rank is the one for the lobby's queue", () => {
    const member: LobbyMember = { puuid: "a", name: "A", isLeader: false, ready: true, isLocal: false, positions: null, canInvite: false, ranks: { solo: { tier: "emerald", division: 2 }, flex: { tier: "master", division: null } } };
    expect(memberRank(member, 420)).toBe("Emerald II");
    expect(memberRank(member, 440)).toBe("Master");
    expect(memberRank(member, 400)).toBeNull();
    expect(memberRank(member, null)).toBeNull();
    expect(memberRank({ ...member, ranks: { solo: null, flex: null } }, 420)).toBe("Unranked");
    expect(memberRank({ ...member, ranks: null }, 420)).toBe("–");
  });
  test("what blocks starting", () => {
    expect(startBlocker(lobby)).toBeNull();
    expect(startBlocker({ ...lobby, isLeader: false })).toContain("leader");
    expect(startBlocker({ ...lobby, canStart: false })).toContain("can't start");
    expect(startBlocker({ ...lobby, isLeader: false, rankGapTooLarge: true })).toContain("Rank difference");
    expect(startBlocker({ ...lobby, isCustom: true })).toBeNull();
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
  test("fill is only a first choice and has no second", () => {
    expect(pickRole(["top", "middle"], 0, "fill")).toEqual(["fill", null]);
    expect(pickRole([null, null], 0, "fill")).toEqual(["fill", null]);
    expect(pickRole(["fill", null], 1, "top")).toEqual(["fill", null]);
    expect(pickRole(["top", "middle"], 1, "fill")).toEqual(["top", "middle"]);
    expect(pickRole(["fill", null], 0, "top")).toEqual(["top", null]);
    expect(pickRole(["top", "fill"], 0, "jungle")).toEqual(["jungle", null]);
  });
  test("the secondary menu has no fill, the primary has", () => {
    expect(SECONDARY_ROLES).not.toContain("fill");
    expect(ROLES).toContain("fill");
  });
});

describe("roleIssues", () => {
  type Pair = [string | null, string | null];
  const party = (...pairs: (Pair | null)[]) =>
    roleIssues({
      members: pairs.map((positions, i) => ({ name: i === 0 ? null : `Friend ${i}`, isLeader: i === 0, ready: true, isLocal: i === 0, positions })),
    } as Parameters<typeof roleIssues>[0]);

  test("distinct pairs, sharing one lane, and any number of fills are fine", () => {
    expect(party(["middle", "bottom"], ["middle", "top"], ["fill", null], ["fill", null]).summary).toBeNull();
  });
  test("the same pair clashes in either order", () => {
    for (const other of [["middle", "bottom"], ["bottom", "middle"]] as Pair[]) {
      const issues = party(["middle", "bottom"], other);
      expect(issues.clashes).toEqual([{ names: "You and Friend 1", roles: "Mid + Bot" }]);
      expect(issues.summary).toBe("1 role clash");
      expect([...issues.clashing]).toEqual([0, 1]);
    }
  });
  test("two other members can clash", () => {
    const issues = party(["middle", "bottom"], ["top", "jungle"], ["jungle", "top"]);
    expect(issues.clashes).toEqual([{ names: "Friend 1 and Friend 2", roles: "Top + Jungle" }]);
    expect([...issues.clashing]).toEqual([1, 2]);
  });
  test("everyone must have chosen", () => {
    expect(party([null, null]).summary).toBe("You need roles");
    expect(party(["top", "middle"], ["top", null]).summary).toBe("1 player needs roles");
    expect(party(["top", "middle"], [null, null], [null, null]).summary).toBe("2 players need roles");
    expect(party([null, null], [null, null]).summary).toBe("You and 1 other need roles");
    const all = party(["top", null], [null, null], [null, null]);
    expect(all.missing).toEqual(["You", "Friend 1", "Friend 2"]);
    expect(all.summary).toBe("You and 2 others need roles");
  });
  test("missing roles and clashes share one summary", () => {
    expect(party(["top", "middle"], ["middle", "top"], [null, null]).summary).toBe("1 player needs roles · 1 role clash");
    expect(party(["top", "middle"], ["middle", "top"], ["top", "middle"]).summary).toBe("3 role clashes");
  });
  test("a custom lobby needs one role each, and two players may share it", () => {
    const custom = (...pairs: Pair[]) =>
      roleIssues({
        isCustom: true,
        members: pairs.map((positions, i) => ({ name: `Friend ${i}`, isLeader: false, ready: true, isLocal: false, positions })),
      } as Parameters<typeof roleIssues>[0]);
    expect(custom(["top", null], ["top", null]).summary).toBeNull();
    expect(custom([null, null]).summary).toBe("1 player needs a role");
  });
  test("modes without positions have no rules", () => {
    expect(party(null, null).summary).toBeNull();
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
  test("my own hover comes from my ban action, once bans are open and until it is locked", () => {
    const hover = (status: MyAction["status"], phase: SupportedChampSelect["phase"] = "banPick") =>
      banSlots(cs({ phase, localCellId: 1, myTeam: [player({ cellId: 0 }), player({ cellId: 1, isLocal: true })], myActions: [{ ...action("ban", status), championId: 22 }] })).allyHover[1];
    expect(hover("inProgress")).toBe(22);
    expect(hover("completed")).toBeNull();
    expect(hover("inProgress", "planning")).toBeNull();
  });
});

describe("draft order", () => {
  const team = (ids: number[]) => ids.map((cellId) => player({ cellId }));
  const draft = { myTeam: team([0, 1, 2]), theirTeam: team([5, 6, 7]), pickTurns: [[0], [5, 6], [1, 2], [7]] };

  test("picking and next follow the active turn", () => {
    const order = draftOrderOf(cs({ ...draft, activeCellIds: [5, 6] }), { kind: "waitPick", cellIds: [5, 6] });
    expect([order.picking, order.next]).toEqual([[5, 6], [1, 2]]);
    expect([turnStateOf(order, 5), turnStateOf(order, 1), turnStateOf(order, 0)]).toEqual(["picking", "next", null]);
    expect(order.allyFirst).toBe(true);
  });

  test("on my pick, a paired teammate who locked in is no longer picking", () => {
    const mine = { kind: "myPick" as const, action: action("pick", "inProgress") };
    const pair = { ...draft, localCellId: 2 };
    expect(draftOrderOf(cs({ ...pair, activeCellIds: [1, 2] }), mine).picking).toEqual([1, 2]);
    const order = draftOrderOf(cs({ ...pair, activeCellIds: [2] }), mine);
    expect([order.picking, order.next]).toEqual([[2], [7]]);
  });

  test("my turn is never shown as the previous turn's, even while the active cells are stale", () => {
    const order = draftOrderOf(cs({ ...draft, localCellId: 2, activeCellIds: [6] }), { kind: "myPick", action: action("pick", "inProgress") });
    expect([order.picking, order.next]).toEqual([[2], [7]]);
  });

  test("only my own pick turns the screen blue", () => {
    expect(draftModeOf({ kind: "myPick", action: action("pick", "inProgress") })).toBe("pick");
    expect(draftModeOf({ kind: "waitPick", cellIds: [1] })).toBeNull();
    expect(draftModeOf({ kind: "waitBans" })).toBe("ban");
  });

  test("before picks the first turn is next; after them nothing is", () => {
    const early = draftOrderOf(cs(draft), { kind: "waitBans" });
    expect([early.picking, early.next]).toEqual([[], [0]]);
    expect(draftOrderOf(cs(draft), { kind: "other", label: "Final picks" }).next).toEqual([]);
  });

  test("an agent without turns still marks who is picking", () => {
    const order = draftOrderOf(cs({ activeCellIds: [2] }), { kind: "waitPick", cellIds: [2] });
    expect([order.picking, order.next, order.allyFirst]).toEqual([[2], [], null]);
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

  const kinds = (c: Parameters<typeof swapsWith>[0], cellId: number) => swapsWith(c, cellId).map((o) => o.kind);
  const open = (id: number, cellId: number) => [{ id, cellId, state: "available" as const }];

  test("swapsWith lists every open swap: pick order, position, champion", () => {
    const all = cs({ ...early, trades: open(5, 2), pickOrderSwaps: open(6, 2), positionSwaps: open(7, 2) });
    expect(kinds(all, 2)).toEqual(["pickOrder", "position", "trade"]);
    expect(swapsWith(swapCs, 4).map((o) => o.swap.state)).toEqual(["sent"]);
    expect(swapsWith(swapCs, 9)).toEqual([]);
  });

  test("incomingSwap finds the offer waiting for my answer", () => {
    expect(incomingSwap(swapCs)).toEqual({ kind: "pickOrder", swap: { id: 1, cellId: 3, state: "received" } });
    expect(incomingSwap(cs({}))).toBeNull();
  });

  test("an invalid swap drops out, a blocked one is still listed", () => {
    expect(kinds(cs({ ...early, trades: [{ id: 0, cellId: 1, state: "invalid" }], positionSwaps: [{ id: 0, cellId: 1, state: "busy" }] }), 1)).toEqual(["position"]);
  });

  test("the disc shows the most urgent state", () => {
    const disc = (over: Parameters<typeof cs>[0]) => swapDiscOf(swapsWith(cs({ ...early, ...over }), 1))?.state ?? null;
    const one = (state: "available" | "sent" | "received" | "busy") => [{ id: 0, cellId: 1, state }];
    expect(disc({ positionSwaps: one("available") })).toBe("open");
    expect(disc({ trades: one("available"), positionSwaps: one("sent") })).toBe("sent");
    expect(disc({ trades: one("available"), positionSwaps: one("received") })).toBe("received");
    expect(disc({ trades: one("busy"), positionSwaps: one("available") })).toBe("open");
    expect(disc({ positionSwaps: one("busy") })).toBe("busy");
    expect(disc({})).toBeNull();
  });

  test("a position swap follows the client's state alone: while planning, after locks, in finalization", () => {
    const offer = { positionSwaps: open(0, 1) };
    const picked = { myTeam: [player({ cellId: 1, championId: 54, pickLocked: true })], myActions: [action("pick", "completed")] };
    expect(kinds(cs({ ...early, ...offer, phase: "planning" }), 1)).toEqual(["position"]);
    expect(kinds(cs({ ...picked, ...offer }), 1)).toEqual(["position"]);
    expect(kinds(cs({ ...picked, ...offer, phase: "finalization" }), 1)).toEqual(["position"]);
  });

  test("a pick-order swap is not offered once I or the teammate has picked, but still is while either of us is mid-turn", () => {
    const offer = { pickOrderSwaps: [{ id: 0, cellId: 1, state: "available" as const }] };
    expect(swapsWith(cs({ ...early, ...offer }), 1)[0]?.kind).toBe("pickOrder");
    expect(swapsWith(cs({ ...early, ...offer, myTeam: [player({ cellId: 1, championId: 54, pickLocked: true })] }), 1)).toEqual([]);
    expect(swapsWith(cs({ ...early, ...offer, activeCellIds: [1] }), 1)[0]?.kind).toBe("pickOrder");
    expect(swapsWith(cs({ ...early, ...offer, myActions: [action("pick", "inProgress")] }), 1)[0]?.kind).toBe("pickOrder");
    expect(swapsWith(cs({ ...early, ...offer, myActions: [action("pick", "completed")] }), 1)).toEqual([]);
    expect(swapsWith(cs({ ...early, ...offer, phase: "finalization" }), 1)).toEqual([]);
  });

  test("a preset champion without a locked pick does not hide the swap", () => {
    const offer = { pickOrderSwaps: [{ id: 0, cellId: 1, state: "available" as const }] };
    expect(swapsWith(cs({ ...early, ...offer, myTeam: [player({ cellId: 1, championId: 54 })] }), 1)[0]?.kind).toBe("pickOrder");
  });

  test("a trade follows the client's state alone, a picked teammate included", () => {
    const trade = { trades: [{ id: 0, cellId: 1, state: "available" as const }] };
    const picked = { myTeam: [player({ cellId: 1, championId: 54, pickLocked: true })], myActions: [action("pick", "completed")] };
    expect(swapsWith(cs({ ...picked, ...trade }), 1)[0]?.kind).toBe("trade");
  });

  test("a swap I already sent can still be cancelled", () => {
    const sent = { pickOrderSwaps: [{ id: 0, cellId: 1, state: "sent" as const }] };
    expect(swapsWith(cs({ myTeam: [player({ cellId: 1, championId: 54, pickLocked: true })], ...sent }), 1)[0]?.swap.state).toBe("sent");
  });
});

test("an invite reads like the client's own", () => {
  const invite = { id: "a", from: null, queueId: 440, gameMode: "CLASSIC", mapId: 11, party: { size: 1, max: 5 }, canAccept: true };
  expect(inviteSummary(invite)).toBe("1/5 Ranked Flex (SR)");
  expect(inviteSummary({ ...invite, party: null })).toBe("Ranked Flex (SR)");
  expect(inviteSummary({ ...invite, queueId: 1750, gameMode: "CHERRY", mapId: 30, party: null })).toBe("Arena");
});

describe("inviteIndex", () => {
  const list = (...ids: string[]) => ids.map((id) => ({ id, from: null, queueId: 440, gameMode: "CLASSIC", mapId: 11, party: null, canAccept: true }));
  test("starts on the newest and follows the viewed invite when another arrives", () => {
    expect(inviteIndex(list("a", "b"), null)).toBe(0);
    expect(inviteIndex(list("new", "a", "b"), { id: "a", index: 0 })).toBe(1);
  });
  test("moves to the next one when the viewed invite goes, or back from the end", () => {
    expect(inviteIndex(list("a", "c"), { id: "b", index: 1 })).toBe(1);
    expect(inviteIndex(list("a"), { id: "b", index: 1 })).toBe(0);
    expect(inviteIndex([], { id: "b", index: 1 })).toBe(0);
  });
});
