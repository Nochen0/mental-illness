import { afterEach, describe, expect, test } from "bun:test";
import { playRankedDraft } from "../mock/scenario";
import { startAgentHarness } from "./agentHarness";

let h: Awaited<ReturnType<typeof startAgentHarness>>;
afterEach(async () => h.close());

describe("phone drives a full ranked draft", () => {
  test("pair, accept, ban, pick, spells, runes, and the phone's state matches the agent's", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    const results: Record<string, unknown> = {};
    const done = new Set<string>();
    const once = (key: string, run: () => Promise<unknown>) => {
      if (done.has(key)) return;
      done.add(key);
      run().then((r) => (results[key] = r));
    };

    const watcher = setInterval(() => {
      const s = phone.state;
      if (s.readyCheck?.canAccept) once("accept", () => phone.command({ name: "accept" }));
      const cs = s.champSelect;
      if (!cs?.supported) return;
      if (cs.phase === "finalization") {
        once("spells", () => phone.command({ name: "setSpells", spell1Id: 4, spell2Id: 12 }));
        once("runes", () => phone.command({ name: "selectRunePage", pageId: 1002 }));
      }
      if (cs.phase !== "banPick") return;
      const ban = cs.myActions.find((a) => a.type === "ban" && a.status === "inProgress");
      if (ban) once("ban", () => phone.command({ name: "ban", actionId: ban.actionId, championId: 119 }));
      const pick = cs.myActions.find((a) => a.type === "pick" && a.status === "inProgress");
      if (pick) once("pick", () => phone.command({ name: "pick", actionId: pick.actionId, championId: 88 }));
    }, 10);

    try {
      await playRankedDraft(h.mock);
      await phone.until(() => phone.state.phase === "InProgress");
      await h.mock.waitFor(() => h.mock.writes.length === 5);
      expect(Object.values(results).every((r) => (r as { ok: boolean }).ok)).toBe(true);
      expect(Object.keys(results).sort()).toEqual(["accept", "ban", "pick", "runes", "spells"]);
      expect(h.mock.writes.every((w) => w.status < 300)).toBe(true);
      expect(phone.state).toEqual(h.agent.store.current);
      expect(phone.resyncs).toBe(0);
    } finally {
      clearInterval(watcher);
    }
  });

  test("list commands during champ select keep owned, pickable and bannable apart", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    h.mock.startChampSelect();
    await phone.until(() => phone.state.champSelect?.supported === true);
    const ids = async (kind: "owned" | "pickable" | "bannable") => {
      const r = await phone.command({ name: "listChampions", kind });
      expect(r.ok).toBe(true);
      return r.data?.kind === "champions" ? r.data.championIds : [];
    };
    const owned = await ids("owned");
    const pickable = await ids("pickable");
    const bannable = await ids("bannable");
    expect(Math.max(...bannable)).toBeGreaterThan(Math.max(...owned));
    expect(bannable.length).toBeGreaterThan(owned.length);
    expect(pickable.length).toBeGreaterThan(0);
  });

  test("a teammate's hover stays in bannable and cannot be banned", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    h.mock.startChampSelect();
    h.mock.beginBanPick();
    await phone.until(() => phone.state.champSelect?.supported === true && phone.state.champSelect.phase === "banPick");
    h.mock.botHover(1, 150);
    await phone.until(() => phone.state.champSelect?.supported === true && phone.state.champSelect.myTeam.some((p) => p.pickIntent === 150));
    const r = await phone.command({ name: "listChampions", kind: "bannable" });
    expect(r.data?.kind === "champions" && r.data.championIds.includes(150)).toBe(true);
    const ban = await phone.command({ name: "ban", actionId: 2, championId: 150 });
    expect(ban).toMatchObject({ ok: false, error: "championUnavailable" });
  });

  test("spell keys are read from the client's input settings", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    const r = await phone.command({ name: "getSpellKeys" });
    expect(r).toMatchObject({ ok: true, data: { kind: "spellKeys", keys: ["D", "F"] } });
  });

  test("rune pages list and out-of-turn commands are refused", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    const pages = await phone.command({ name: "listRunePages" });
    expect(pages.data?.kind).toBe("runePages");
    h.mock.startChampSelect();
    await phone.until(() => phone.state.champSelect !== null);
    expect(await phone.command({ name: "ban", actionId: 14, championId: 5 })).toMatchObject({ ok: false });
  });
});
