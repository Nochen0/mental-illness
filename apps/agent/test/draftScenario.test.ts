import { describe, expect, test } from "bun:test";
import { applyEvent, initialState, type AgentState } from "@mental-illness/protocol";
import { checkAction } from "../src/champSelect/guards";
import { LcuHttpError } from "../src/lcu/rest";
import { playRankedDraft } from "../mock/scenario";
import { startHarness, untilState } from "./harness";

describe("a full ranked draft against the mock", () => {
  test("the agent accepts, bans, picks, sets spells and picks a rune page, and state stays consistent", async () => {
    const h = await startHarness();
    const errors: unknown[] = [];
    const done = new Set<string>();
    const once = (key: string, fn: () => Promise<unknown>) => {
      if (done.has(key)) return;
      done.add(key);
      fn().catch((err) => errors.push(err));
    };

    // the agent's decision loop, as the phone commands will drive it in step 3
    h.store.subscribe((_, s: AgentState) => {
      const api = h.conn.api;
      if (!api) return;
      if (s.readyCheck?.canAccept) once("accept", () => api.acceptReadyCheck());
      const cs = s.champSelect;
      if (cs?.supported && cs.phase === "finalization") {
        once("spells", () => api.setSpells(4, 12));
        once("runes", () => api.selectRunePage(1002));
      }
      if (!cs?.supported || cs.phase !== "banPick") return;
      const ban = cs.myActions.find((a) => a.type === "ban" && a.status === "inProgress");
      if (ban && checkAction(cs, { kind: "ban", actionId: ban.actionId, championId: 119 }).ok) {
        once("ban", () => api.lockIn(ban.actionId, 119));
      }
      const pick = cs.myActions.find((a) => a.type === "pick" && a.status === "inProgress");
      if (pick && checkAction(cs, { kind: "pick", actionId: pick.actionId, championId: 88 }).ok) {
        once("pick", () => api.lockIn(pick.actionId, 88));
      }
    });

    try {
      await untilState(h.store, (s) => s.lcu === "connected");
      await playRankedDraft(h.mock);
      await untilState(h.store, (s) => s.phase === "InProgress");
      expect(await h.mock.waitFor(() => h.mock.writes.length === 7)).toBe(true);

      expect(errors).toEqual([]);
      expect(h.mock.writes.map((w) => `${w.method} ${w.path}`)).toEqual([
        "POST /lol-matchmaking/v1/ready-check/accept",
        "PATCH /lol-champ-select/v1/session/actions/2",
        "POST /lol-champ-select/v1/session/actions/2/complete",
        "PATCH /lol-champ-select/v1/session/actions/14",
        "POST /lol-champ-select/v1/session/actions/14/complete",
        "PATCH /lol-champ-select/v1/session/my-selection",
        "PUT /lol-perks/v1/currentpage",
      ]);
      expect(h.mock.writes.every((w) => w.status < 300)).toBe(true);

      const ban = h.events.find((e) => e.name === "bansAdded" && e.bans.some((b) => b.championId === 119));
      expect(ban).toBeDefined();
      expect(h.events.filter((e) => e.name === "champSelect").map((e) => e.name === "champSelect" && e.champSelect?.supported)).toEqual([true, undefined]);
    } finally {
      await h.close();
    }
  });

  test("events replayed from nothing rebuild exactly the state the store ended in", async () => {
    const h = await startHarness();
    try {
      await untilState(h.store, (s) => s.lcu === "connected");
      await playRankedDraft(h.mock, { autoLocal: true, localTimeoutMs: 20 });
      await untilState(h.store, (s) => s.phase === "InProgress");
      expect(h.events.reduce(applyEvent, initialState)).toEqual(h.store.current);
      expect(h.events.length).toBeGreaterThan(40);
    } finally {
      await h.close();
    }
  });

  test("enemy bans only appear at the reveal", async () => {
    const h = await startHarness();
    const banCounts: number[] = [];
    h.store.subscribe((_, s) => {
      if (s.champSelect?.supported) banCounts.push(s.champSelect.bans.length);
    });
    try {
      await untilState(h.store, (s) => s.lcu === "connected");
      await playRankedDraft(h.mock, { autoLocal: true, localTimeoutMs: 20 });
      await untilState(h.store, (s) => s.phase === "InProgress");
      expect(Math.max(...banCounts.filter((n) => n < 10))).toBe(5);
      expect(banCounts.at(-1)).toBe(10);
    } finally {
      await h.close();
    }
  });

  test("a dodge sends the phase back to Matchmaking and clears champ select", async () => {
    const h = await startHarness();
    try {
      await untilState(h.store, (s) => s.lcu === "connected");
      h.mock.startChampSelect();
      await untilState(h.store, (s) => s.champSelect !== null);
      h.mock.dodge();
      const state = await untilState(h.store, (s) => s.phase === "Matchmaking");
      expect(state.champSelect).toBeNull();
      expect(state.queueId).toBeNull();
    } finally {
      await h.close();
    }
  });

  test("acting out of turn is rejected by the client and surfaces as an LcuHttpError", async () => {
    const h = await startHarness();
    try {
      await untilState(h.store, (s) => s.lcu === "connected");
      h.mock.startChampSelect();
      await untilState(h.store, (s) => s.champSelect !== null);
      await expect(h.conn.api!.lockIn(14, 236)).rejects.toBeInstanceOf(LcuHttpError);
    } finally {
      await h.close();
    }
  });

  test("a draft in an unsupported queue is reported as unsupported and the guard blocks every action", async () => {
    const h = await startHarness({ mock: { queueId: 450 } });
    try {
      await untilState(h.store, (s) => s.lcu === "connected");
      h.mock.startChampSelect();
      const state = await untilState(h.store, (s) => s.champSelect !== null);
      expect(state.champSelect).toEqual({ supported: false, queueId: 450 });
      expect(checkAction(state.champSelect, { kind: "ban", actionId: 2, championId: 1 })).toEqual({ ok: false, error: "unsupportedMode" });
    } finally {
      await h.close();
    }
  });
});
