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

  test("a pick-order swap: request, cancel, then a teammate's offer is accepted", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    h.mock.startChampSelect();
    await phone.until(() => phone.state.champSelect?.supported === true);
    h.mock.openSwaps("pickOrder");
    const swaps = () => (phone.state.champSelect?.supported ? phone.state.champSelect.pickOrderSwaps : []);
    await phone.until(() => swaps().length === 4);

    expect((await phone.command({ name: "swap", kind: "pickOrder", op: "request", id: 1 })).ok).toBe(true);
    await phone.until(() => swaps().find((x) => x.id === 1)?.state === "sent");
    expect((await phone.command({ name: "swap", kind: "pickOrder", op: "cancel", id: 1 })).ok).toBe(true);
    await phone.until(() => swaps().find((x) => x.id === 1)?.state === "available");

    // refused by the agent's own guard, so nothing reaches the client
    const writes = h.mock.writes.length;
    expect(await phone.command({ name: "swap", kind: "pickOrder", op: "accept", id: 1 })).toMatchObject({ ok: false, error: "swapUnavailable" });
    expect(h.mock.writes.length).toBe(writes);

    h.mock.botSwap("pickOrder", 3, "received");
    await phone.until(() => swaps().some((x) => x.state === "received"));
    const offer = swaps().find((x) => x.state === "received")!;
    expect((await phone.command({ name: "swap", kind: "pickOrder", op: "accept", id: offer.id })).ok).toBe(true);
    await phone.until(() => swaps().find((x) => x.id === offer.id)?.state === "busy");
    expect(phone.state).toEqual(h.agent.store.current);
  });

  test("a position swap: request, cancel, then a teammate's offer is accepted", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    h.mock.startChampSelect();
    await phone.until(() => phone.state.champSelect?.supported === true);
    h.mock.openSwaps("position");
    const swaps = () => (phone.state.champSelect?.supported ? phone.state.champSelect.positionSwaps : []);
    await phone.until(() => swaps().length === 4);

    expect((await phone.command({ name: "swap", kind: "position", op: "request", id: 1 })).ok).toBe(true);
    await phone.until(() => swaps().find((x) => x.id === 1)?.state === "sent");
    expect(swaps().find((x) => x.id === 1)!.msLeft).toBeGreaterThan(14000);
    expect((await phone.command({ name: "swap", kind: "position", op: "cancel", id: 1 })).ok).toBe(true);
    await phone.until(() => swaps().find((x) => x.id === 1)?.state === "available");

    h.mock.botSwap("position", 3, "received");
    await phone.until(() => swaps().some((x) => x.state === "received"));
    const offer = swaps().find((x) => x.state === "received")!;
    expect((await phone.command({ name: "swap", kind: "position", op: "accept", id: offer.id })).ok).toBe(true);
    await phone.until(() => swaps().find((x) => x.id === offer.id)?.state === "busy");
    expect(h.mock.writes.every((w) => w.status < 300)).toBe(true);
    expect(phone.state).toEqual(h.agent.store.current);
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

  test("skins: all listed after locking in, only unlocked ones can be chosen", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    h.mock.startChampSelect();
    await phone.until(() => phone.state.champSelect !== null);
    expect(await phone.command({ name: "listSkins" })).toMatchObject({ ok: false, error: "skinUnavailable" });

    h.mock.beginBanPick();
    h.mock.botBans();
    h.mock.finishBans();
    h.mock.startPickRound(0);
    h.mock.botPicks(0);
    h.mock.startPickRound(1);
    h.mock.botPicks(1);
    h.mock.startPickRound(2);
    await phone.until(() => phone.state.champSelect?.supported === true && phone.state.champSelect.myActions.some((a) => a.type === "pick" && a.status === "inProgress"));
    expect(await phone.command({ name: "pick", actionId: 14, championId: 111 })).toMatchObject({ ok: true });
    const me = () => (phone.state.champSelect?.supported ? phone.state.champSelect.myTeam.find((p) => p.isLocal) : undefined);
    await phone.until(() => me()?.pickLocked === true);
    expect(me()?.skinId).toBe(111000);

    const listed = await phone.command({ name: "listSkins" });
    expect(listed.data).toEqual({
      kind: "skins",
      championId: 111,
      skins: [
        { id: 111000, name: "Champion 111", unlocked: true, chromas: [] },
        {
          id: 111001,
          name: "Owned Skin",
          unlocked: true,
          chromas: [
            { id: 111002, name: "Owned Skin Amber", unlocked: true, colors: ["#D8A100", "#D8A100"] },
            { id: 111003, name: "Owned Skin Brick", unlocked: false, colors: ["#9A2D43", "#9A2D43"] },
          ],
        },
        { id: 111004, name: "Unowned Skin", unlocked: false, chromas: [] },
      ],
    });
    expect(await phone.command({ name: "setSkin", skinId: 111004 })).toMatchObject({ ok: false, error: "skinUnavailable" });
    expect(await phone.command({ name: "setSkin", skinId: 111003 })).toMatchObject({ ok: false, error: "skinUnavailable" });
    expect((await phone.command({ name: "setSkin", skinId: 111002 })).ok).toBe(true);
    await phone.until(() => me()?.skinId === 111002);

    const wards = await phone.command({ name: "listWards" });
    expect(wards.data?.kind === "wards" && wards.data.wards.map((w) => w.id)).toEqual([0, 1, 2]);
    expect(await phone.command({ name: "setWard", wardId: 3 })).toMatchObject({ ok: false, error: "wardUnavailable" });
    expect((await phone.command({ name: "setWard", wardId: 2 })).ok).toBe(true);
    expect((await phone.command({ name: "listWards" })).data).toMatchObject({ kind: "wards", selectedId: 2 });
    expect(phone.state).toEqual(h.agent.store.current);
  });

  test("wards are refused outside champ select", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    expect(await phone.command({ name: "listWards" })).toMatchObject({ ok: false, error: "notInChampSelect" });
    expect(await phone.command({ name: "setWard", wardId: 1 })).toMatchObject({ ok: false, error: "notInChampSelect" });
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

  test("scratch rune page: created once, then updated and selected, the player's pages untouched", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    const page = { name: "ignored", primaryStyleId: 8100, subStyleId: 8200, selectedPerkIds: [8112, 8126, 8140, 8106, 8226, 8237, 5008, 5008, 5011] };

    // all three slots are taken: a temporary page is tried, and the agent will not make room by deleting one
    expect(await phone.command({ name: "setScratchRunePage", page })).toMatchObject({ ok: false, error: "runePagesFull" });
    expect(h.mock.pages.map((p) => p.id)).toEqual([1001, 1002, 1003]);
    expect(h.mock.writes.filter((w) => w.method === "POST").map((w) => (w.body as { isTemporary?: boolean }).isTemporary)).toEqual([undefined, true]);

    h.mock.pages = h.mock.pages.slice(0, 2);
    expect(await phone.command({ name: "setScratchRunePage", page })).toMatchObject({ ok: true });
    expect(await phone.command({ name: "setScratchRunePage", page: { ...page, primaryStyleId: 8200 } })).toMatchObject({ ok: true });
    const scratch = h.mock.pages.filter((p) => p.name === "Mobile");
    expect(scratch).toHaveLength(1);
    expect(scratch[0]).toMatchObject({ primaryStyleId: 8200, current: true });
    expect(h.mock.pages.filter((p) => p.name !== "Mobile").map((p) => p.id)).toEqual([1001, 1002]);

    await phone.command({ name: "selectRunePage", pageId: 1001 });
    await phone.command({ name: "setScratchRunePage", page });
    expect(h.mock.pages.find((p) => p.name === "Mobile")).toMatchObject({ primaryStyleId: 8100, current: true });
  });

  test("recommended runes are only listed in a draft, and empty until the champion and role are known", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    expect(await phone.command({ name: "listRecommendedRunes" })).toMatchObject({ ok: false, error: "notInChampSelect" });
    h.mock.startChampSelect();
    await phone.until(() => phone.state.champSelect !== null);
    expect(await phone.command({ name: "listRecommendedRunes" })).toMatchObject({ ok: true, data: { kind: "recommendedRunes", pages: [] } });
  });
});
