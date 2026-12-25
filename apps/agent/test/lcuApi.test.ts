import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { LcuApi } from "../src/lcu/api";
import { LcuAuthError, LcuHttp, LcuHttpError, LcuUnavailableError } from "../src/lcu/rest";
import { translateChampionIds, translateOwnedChampionIds, translateRecommendedRunePages, translateRunePages } from "../src/lcu/translate";
import { MockLcu, OWNED_COUNT } from "../mock/server";

let mock: MockLcu;
const api = (password = mock.password, port = mock.port) =>
  new LcuApi(new LcuHttp({ port, password, source: "lockfile" }));

beforeEach(async () => {
  mock = new MockLcu();
  await mock.start();
});
afterEach(() => mock.stop());

describe("LcuHttp", () => {
  test("talks TLS to a self-signed loopback server with basic auth", async () => {
    expect(await api().getPhase()).toBe("None");
  });

  test("a wrong password is an auth error", async () => {
    await expect(api("nope").getPhase()).rejects.toBeInstanceOf(LcuAuthError);
  });

  test("a dead port is an unavailable error", async () => {
    const port = mock.port;
    mock.stop();
    await expect(api(mock.password, port).getPhase()).rejects.toBeInstanceOf(LcuUnavailableError);
  });
});

describe("reads", () => {
  test("session and ready check are null outside their phases", async () => {
    expect(await api().getChampSelectSession()).toBeNull();
    expect(await api().getReadyCheck()).toBeNull();
  });

  test("owned champions are not available until the client has loaded them", async () => {
    mock.ownedReady = false;
    expect(await api().getOwnedChampions()).toBeNull();
    mock.ownedReady = true;
    expect(translateOwnedChampionIds(await api().getOwnedChampions())).toHaveLength(OWNED_COUNT);
  });

  test("champion id lists parse, including the [-1] the client sends for bannable", async () => {
    mock.startChampSelect();
    expect(translateChampionIds(await api().getBannableChampionIds())).toEqual([-1]);
    expect(translateChampionIds(await api().getPickableChampionIds())).toHaveLength(OWNED_COUNT);
  });
});

describe("writes", () => {
  test("fail with LcuHttpError outside a draft", async () => {
    await expect(api().hoverAction(2, 119)).rejects.toBeInstanceOf(LcuHttpError);
    await expect(api().acceptReadyCheck()).rejects.toBeInstanceOf(LcuHttpError);
  });

  test("hover then lock a ban", async () => {
    mock.startChampSelect();
    mock.beginBanPick();
    await api().hoverAction(2, 119);
    expect(mock.localAction("ban")).toMatchObject({ championId: 119, completed: false });
    await api().completeAction(2);
    expect(mock.localAction("ban")).toMatchObject({ championId: 119, completed: true, isInProgress: false });
  });

  test("lockIn is a single patch with completed: true", async () => {
    mock.startChampSelect();
    mock.beginBanPick();
    await api().lockIn(2, 119);
    expect(mock.writes.map((w) => `${w.method} ${w.path}`)).toEqual(["PATCH /lol-champ-select/v1/session/actions/2"]);
    expect(mock.localAction("ban")).toMatchObject({ championId: 119, completed: true, isInProgress: false });
  });

  test("lockIn falls back to hover plus complete when the client refuses the combined patch", async () => {
    const calls: string[] = [];
    const http = {
      request: async (method: string, path: string, body?: unknown) => {
        calls.push(`${method} ${path} ${JSON.stringify(body ?? null)}`);
        return { status: calls.length === 1 ? 400 : 204, body: calls.length === 1 ? { message: "no" } : null };
      },
    } as unknown as LcuHttp;
    await new LcuApi(http).lockIn(2, 119);
    expect(calls).toEqual([
      'PATCH /lol-champ-select/v1/session/actions/2 {"championId":119,"completed":true}',
      'PATCH /lol-champ-select/v1/session/actions/2 {"championId":119}',
      "POST /lol-champ-select/v1/session/actions/2/complete null",
    ]);
  });

  test("lockIn does not fall back on an unreachable client", async () => {
    const http = { request: async () => { throw new LcuUnavailableError("down"); } } as unknown as LcuHttp;
    await expect(new LcuApi(http).lockIn(2, 119)).rejects.toBeInstanceOf(LcuUnavailableError);
  });

  test("declaring intent: a pending pick can be hovered but not locked", async () => {
    mock.startChampSelect();
    await api().hoverAction(14, 236);
    expect(mock.localAction("pick")).toMatchObject({ championId: 236, completed: false });
    await expect(api().completeAction(14)).rejects.toMatchObject({ status: 500 });
  });

  test("the mock refuses bans during planning, someone else's action, and a taken champion", async () => {
    mock.startChampSelect();
    await expect(api().hoverAction(2, 119)).rejects.toMatchObject({ status: 500 });
    await expect(api().hoverAction(3, 236)).rejects.toMatchObject({ status: 500 });
    mock.beginBanPick();
    mock.botBans();
    await expect(api().lockIn(2, 100)).rejects.toMatchObject({ status: 500 });
  });

  test("spells", async () => {
    mock.startChampSelect();
    await api().setSpells(4, 12);
    expect(mock.session?.myTeam[2]).toMatchObject({ spell1Id: 4, spell2Id: 12 });
  });
});

describe("runes", () => {
  const page = { name: "mid", primaryStyleId: 8100, subStyleId: 8300, selectedPerkIds: [1, 2, 3, 4, 5, 6, 7, 8, 9] };

  test("lists pages", async () => {
    const pages = translateRunePages(await api().getRunePages());
    expect(pages?.map((p) => p.id)).toEqual([1001, 1002, 1003]);
    expect(pages?.filter((p) => p.isCurrent)).toHaveLength(1);
  });

  test("selects a page", async () => {
    await api().selectRunePage(1002);
    expect(translateRunePages(await api().getRunePages())?.find((p) => p.isCurrent)?.id).toBe(1002);
  });

  test("a full page list refuses a new page until one is deleted", async () => {
    await expect(api().createRunePage(page)).rejects.toMatchObject({ status: 400 });
    await api().deleteRunePage(1003);
    await api().createRunePage(page);
    const pages = translateRunePages(await api().getRunePages());
    expect(pages).toHaveLength(3);
    expect(pages?.find((p) => p.isCurrent)?.name).toBe("mid");
  });

  test("updates a page in place", async () => {
    await api().updateRunePage(1001, { ...page, name: "renamed" });
    expect(translateRunePages(await api().getRunePages())?.[0]?.name).toBe("renamed");
  });
});

describe("recommended runes", () => {
  test("reads and translates the recommended pages, naming each from the client's descriptors", async () => {
    const pages = translateRecommendedRunePages(await api().getRecommendedRunePages(88, "middle", 11));
    expect(pages).toHaveLength(2);
    expect(pages?.[0]).toMatchObject({ name: "Combo Damage & Mana", primaryStyleId: 8100, subStyleId: 8200 });
    expect(pages?.[0]?.selectedPerkIds).toHaveLength(9);
    expect(pages?.[1]?.name).toBeNull();
  });

  test("reads the client's own field names and shapes the name from the keystone and the primary resource", () => {
    const perks = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((id) => ({ id, name: `p${id}` }));
    const real = { keystone: { id: 1, recommendationDescriptor: "Bonus Damage, Sustain" }, perks, primaryPerkStyleId: 8000, secondaryPerkStyleId: 8400, primaryRecommendationAttribute: "kMana" };
    expect(translateRecommendedRunePages([real])).toEqual([{ name: "Bonus Damage, Sustain & Mana", primaryStyleId: 8000, subStyleId: 8400, selectedPerkIds: [1, 2, 3, 4, 5, 6, 7, 8, 9] }]);
    expect(translateRecommendedRunePages([{ ...real, keystone: {}, primaryRecommendationAttribute: "kUtility" }])?.[0]?.name).toBe("Utility");
    expect(translateRecommendedRunePages([{ ...real, keystone: {}, primaryRecommendationAttribute: undefined }])?.[0]?.name).toBeNull();
  });

  test("accepts plain id lists and an explicit name, and drops entries that are not a full page", () => {
    const ids = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const pages = translateRecommendedRunePages([
      { summary: " Combo ", primaryPerkStyleId: 8100, subPerkStyleId: 8200, perks: ids },
      { primaryStyleId: 8100, subStyleId: 8200, selectedPerkIds: [1, 2] },
      "nope",
    ]);
    expect(pages).toEqual([{ name: "Combo", primaryStyleId: 8100, subStyleId: 8200, selectedPerkIds: ids }]);
    expect(translateRecommendedRunePages({})).toBeNull();
  });
});

describe("wards", () => {
  test("the chosen ward is written to the account loadout", async () => {
    await api().setWard("mock-loadout", 2);
    expect(await api().getAccountLoadout()).toMatchObject([{ loadout: { WARD_SKIN_SLOT: { inventoryType: "WARD_SKIN", itemId: 2 } } }]);
  });
});
