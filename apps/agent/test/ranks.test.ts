import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { translateRanks } from "../src/lcu/translate";
import { startHarness, untilState } from "./harness";

describe("translateRanks", () => {
  const stats = (solo: unknown, flex?: unknown) => ({ queueMap: { RANKED_SOLO_5x5: solo, RANKED_FLEX_SR: flex } });

  test("tier and division, and no division from master up", () => {
    expect(translateRanks(stats({ tier: "GOLD", division: "IV" }, { tier: "MASTER", division: "I" }))).toEqual({ solo: { tier: "gold", division: 4 }, flex: { tier: "master", division: null } });
  });
  test("every way of having no rank is unranked", () => {
    for (const entry of [{ tier: "", division: "NA" }, { tier: "NONE", division: "NA" }, null, undefined]) expect(translateRanks(stats(entry))).toEqual({ solo: null, flex: null });
  });
  test("an unreadable answer is unknown, not unranked", () => {
    for (const raw of [null, {}, stats({ tier: 5 })]) expect(translateRanks(raw)).toBeNull();
  });
});

describe("lobby ranks", () => {
  let h: Awaited<ReturnType<typeof startHarness>>;
  beforeEach(async () => {
    h = await startHarness();
    await untilState(h.store, (s) => s.lcu === "connected");
  });
  afterEach(() => h.close());
  const flexOf = (s: typeof h.store.current, i: number) => s.lobby?.members[i]?.ranks?.flex?.tier;

  test("members get their ranks", async () => {
    h.mock.enterLobby({ queueId: 440 }, 5);
    const state = await untilState(h.store, (s) => s.lobby?.members.every((m) => m.ranks !== null) === true);
    expect(state.lobby?.members.map((m) => m.ranks?.flex?.tier ?? null)).toEqual(["platinum", "emerald", "master", "silver", null]);
  });

  test("a failed lookup stays unknown and is retried when the lobby changes", async () => {
    h.mock.ranks["puuid-1"] = null;
    h.mock.enterLobby({ queueId: 440 }, 2);
    await untilState(h.store, (s) => flexOf(s, 0) === "platinum");
    await Bun.sleep(50);
    expect(h.store.current.lobby?.members[1]?.ranks).toBeNull();
    h.mock.ranks["puuid-1"] = { solo: ["", "NA"], flex: ["GOLD", "I"] };
    h.mock.updateLobby((l) => (l.members[1].ready = false));
    await untilState(h.store, (s) => flexOf(s, 1) === "gold");
  });

  test("ranks are read again after a game", async () => {
    h.mock.enterLobby({ queueId: 440 }, 1);
    await untilState(h.store, (s) => flexOf(s, 0) === "platinum");
    h.mock.ranks["puuid-0"] = { solo: ["", "NA"], flex: ["EMERALD", "IV"] };
    h.mock.updateLobby((l) => (l.members[0].ready = false));
    await Bun.sleep(50);
    expect(flexOf(h.store.current, 0)).toBe("platinum");
    h.mock.setPhase("EndOfGame");
    await untilState(h.store, (s) => s.phase === "EndOfGame");
    h.mock.setPhase("Lobby");
    await untilState(h.store, (s) => flexOf(s, 0) === "emerald");
  });

  test("ranks are read again for someone who left and came back", async () => {
    h.mock.enterLobby({ queueId: 440 }, 2);
    await untilState(h.store, (s) => flexOf(s, 1) === "emerald");
    const member = structuredClone(h.mock.lobby!.members[1]);
    h.mock.updateLobby((l) => l.members.pop());
    await untilState(h.store, (s) => s.lobby?.members.length === 1);
    h.mock.ranks["puuid-1"] = { solo: ["", "NA"], flex: ["DIAMOND", "IV"] };
    h.mock.updateLobby((l) => l.members.push(member));
    await untilState(h.store, (s) => flexOf(s, 1) === "diamond");
  });
});
