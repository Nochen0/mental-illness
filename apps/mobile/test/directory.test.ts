import { describe, expect, test } from "bun:test";
import { ChampionDirectory, type CacheStorage, type IconStore } from "../src/champions/directory";
import { championIconUrl, championSplashUrl, parseChampions, parseVersions } from "../src/champions/ddragon";
import { CHECK_ICON, clientIconKey, roleIconUrl } from "../src/champSelect/clientIcons";
import { parseRoles, ROLES_URL } from "../src/champions/roles";
import { runeImageUrl, SHARD_ROWS, shardImageUrl } from "../src/runes/runes";
import { SPELLS, spellIconUrl } from "../src/spells/spells";

const champJson = (version: string, entries: Array<[number, string]>) => ({
  type: "champion",
  version,
  data: Object.fromEntries(entries.map(([id, name]) => [name, { key: String(id), name, image: { full: `${name}.png` } }])),
});

function memoryStorage(initial: string | null = null): CacheStorage & { text: string | null } {
  const s = {
    text: initial,
    read: async () => s.text,
    write: async (t: string) => void (s.text = t),
  };
  return s;
}

function fakeNet(versions: string[], champs: Record<string, ReturnType<typeof champJson>>) {
  const calls: string[] = [];
  let offline = false;
  const fetch = async (url: string) => {
    calls.push(url);
    if (offline) throw new Error("offline");
    if (url.endsWith("/api/versions.json")) return { ok: true, json: async () => versions, text: async () => "" };
    const version = /cdn\/([^/]+)\/data/.exec(url)?.[1] ?? "";
    const body = champs[version];
    return { ok: !!body, json: async () => body, text: async () => "" };
  };
  return { fetch, calls, setOffline: (v: boolean) => (offline = v) };
}

const settle = () => new Promise((r) => setTimeout(r, 0));

describe("parsing", () => {
  test("versions: first entry, anything else is null", () => {
    expect(parseVersions(["16.24.1", "16.23.1"])).toBe("16.24.1");
    expect(parseVersions([])).toBeNull();
    expect(parseVersions({})).toBeNull();
  });

  test("champions: keyed by numeric id, bad entries skipped, empty is null", () => {
    const data = parseChampions({ ...champJson("1.0", [[266, "Aatrox"]]), data: { ...champJson("1.0", [[266, "Aatrox"]]).data, Junk: { key: "x" }, Other: 5 } });
    expect(Object.keys(data!.champions)).toEqual(["266"]);
    expect(championIconUrl("1.0", data!.champions[266]!)).toBe("https://ddragon.leagueoflegends.com/cdn/1.0/img/champion/Aatrox.png");
    expect(championSplashUrl(data!.champions[266]!)).toBe("https://ddragon.leagueoflegends.com/cdn/img/champion/splash/Aatrox_0.jpg");
    expect(championSplashUrl(data!.champions[266]!, 3)).toContain("Aatrox_3.jpg");
    expect(parseChampions({ version: "1", data: {} })).toBeNull();
    expect(parseChampions("nope")).toBeNull();
  });
});

describe("ChampionDirectory", () => {
  test("first launch: empty until the fetch finishes, then fills and caches", async () => {
    const net = fakeNet(["1.0"], { "1.0": champJson("1.0", [[266, "Aatrox"]]) });
    const storage = memoryStorage();
    const dir = new ChampionDirectory({ storage, fetch: net.fetch });
    const seen: Array<number | undefined> = [];
    dir.subscribe(() => seen.push(dir.getSnapshot().data ? 1 : 0));
    await dir.start();
    expect(dir.lookup(266)).toBeUndefined();
    await dir.refresh();
    expect(dir.lookup(266)?.name).toBe("Aatrox");
    expect(dir.getSnapshot().refreshing).toBe(false);
    expect(JSON.parse(storage.text!).version).toBe("1.0");
  });

  test("launch renders from the cache without waiting for the network", async () => {
    const storage = memoryStorage(JSON.stringify(champJson("1.0", [[266, "Aatrox"]])));
    const net = fakeNet(["1.0"], { "1.0": champJson("1.0", [[266, "Aatrox"]]) });
    const dir = new ChampionDirectory({ storage, fetch: net.fetch });
    await dir.start();
    expect(dir.lookup(266)?.name).toBe("Aatrox");
    expect(dir.getSnapshot().refreshing).toBe(true);
    await settle();
    expect(net.calls).toHaveLength(1);
  });

  test("a newer version swaps the data in and the revision changes", async () => {
    const storage = memoryStorage(JSON.stringify(champJson("1.0", [[266, "Aatrox"]])));
    const net = fakeNet(["1.1", "1.0"], { "1.1": champJson("1.1", [[266, "Aatrox"], [999, "Newbie"]]) });
    const dir = new ChampionDirectory({ storage, fetch: net.fetch });
    await dir.start();
    const before = dir.getSnapshot().revision;
    await dir.refresh();
    expect(dir.lookup(999)?.name).toBe("Newbie");
    expect(dir.getSnapshot().revision).toBe(before + 1);
    expect(dir.iconUrl(266)).toContain("/cdn/1.1/");
    expect(JSON.parse(storage.text!).version).toBe("1.1");
  });

  test("offline keeps the cache and does not throw", async () => {
    const storage = memoryStorage(JSON.stringify(champJson("1.0", [[266, "Aatrox"]])));
    const net = fakeNet([], {});
    net.setOffline(true);
    const dir = new ChampionDirectory({ storage, fetch: net.fetch });
    await dir.start();
    await dir.refresh();
    expect(dir.lookup(266)?.name).toBe("Aatrox");
    expect(dir.getSnapshot().refreshing).toBe(false);
  });

  test("a corrupt cache starts empty", async () => {
    const dir = new ChampionDirectory({ storage: memoryStorage("{not json"), fetch: fakeNet([], {}).fetch });
    await dir.start();
    expect(dir.getSnapshot().data).toBeNull();
  });

  test("unknown ids trigger one refresh, then are throttled", async () => {
    let t = 0;
    const storage = memoryStorage(JSON.stringify(champJson("1.0", [[266, "Aatrox"]])));
    const net = fakeNet(["1.0"], {});
    const dir = new ChampionDirectory({ storage, fetch: net.fetch, now: () => t, unknownRefreshGapMs: 60_000 });
    await dir.start();
    await dir.refresh();
    const base = net.calls.length;
    dir.noteIds([266]);
    await settle();
    expect(net.calls.length).toBe(base);
    dir.noteIds([266, 777]);
    await settle();
    expect(net.calls.length).toBe(base + 1);
    t = 10_000;
    dir.noteIds([777]);
    await settle();
    expect(net.calls.length).toBe(base + 1);
    t = 70_000;
    dir.noteIds([777]);
    await settle();
    expect(net.calls.length).toBe(base + 2);
  });

  test("overlapping refreshes share one request", async () => {
    const net = fakeNet(["1.0"], { "1.0": champJson("1.0", [[1, "A"]]) });
    const dir = new ChampionDirectory({ storage: memoryStorage(), fetch: net.fetch });
    await Promise.all([dir.refresh(), dir.refresh(), dir.refresh()]);
    expect(net.calls).toHaveLength(2);
  });
});

function memoryIcons(initial: string[] = []) {
  const files = new Set(initial);
  const failing = new Set<string>();
  const saved: string[] = [];
  const store: IconStore = {
    list: async () => [...files].map((name) => ({ name, uri: `file:///icons/${name}` })),
    save: async (url, name) => {
      if (failing.has(name)) throw new Error("download failed");
      saved.push(url);
      files.add(name);
      return `file:///icons/${name}`;
    },
    remove: async (name) => void files.delete(name),
  };
  return { store, files, failing, saved };
}

describe("icons", () => {
  const two: Array<[number, string]> = [[266, "Aatrox"], [103, "Ahri"]];
  const cached = () => memoryStorage(JSON.stringify(champJson("1.0", two)));

  test("every icon is saved, then served from the phone", async () => {
    const icons = memoryIcons();
    const net = fakeNet(["1.0"], {});
    const dir = new ChampionDirectory({ storage: cached(), fetch: net.fetch, icons: icons.store });
    await dir.start();
    await dir.refresh();
    expect([...icons.files]).toEqual(expect.arrayContaining(["1.0_Aatrox.png", "1.0_Ahri.png"]));
    expect(dir.iconUrl(266)).toBe("file:///icons/1.0_Aatrox.png");
  });

  test("saved icons are used offline from the first render and not downloaded again", async () => {
    const icons = memoryIcons(["1.0_Aatrox.png", "1.0_Ahri.png"]);
    const net = fakeNet([], {});
    net.setOffline(true);
    const dir = new ChampionDirectory({ storage: cached(), fetch: net.fetch, icons: icons.store });
    await dir.start();
    expect(dir.iconUrl(103)).toBe("file:///icons/1.0_Ahri.png");
    await dir.refresh();
    expect(icons.saved.filter((url) => url.includes("/champion/"))).toEqual([]);
  });

  test("a new version replaces icons, keeping the old copy of any that fails", async () => {
    const icons = memoryIcons(["1.0_Aatrox.png", "1.0_Ahri.png"]);
    icons.failing.add("1.1_Ahri.png");
    const net = fakeNet(["1.1"], { "1.1": champJson("1.1", two) });
    const dir = new ChampionDirectory({ storage: cached(), fetch: net.fetch, icons: icons.store });
    await dir.start();
    await dir.refresh();
    expect([...icons.files].filter((n) => /A(atrox|hri)/.test(n)).sort()).toEqual(["1.0_Ahri.png", "1.1_Aatrox.png"]);
    expect(dir.iconUrl(266)).toBe("file:///icons/1.1_Aatrox.png");
    expect(dir.iconUrl(103)).toBe("file:///icons/1.0_Ahri.png");

    icons.failing.clear();
    await dir.refresh();
    expect(dir.iconUrl(103)).toBe("file:///icons/1.1_Ahri.png");
    expect(icons.saved).toContain("https://ddragon.leagueoflegends.com/cdn/1.1/img/champion/Ahri.png");
  });
});

describe("runes and spells", () => {
  const perk = (id: number) => ({ id, name: `p${id}`, icon: `perk-images/Styles/${id}.png` });
  const rawTree = (id: number) => ({ id, name: `t${id}`, icon: `perk-images/Styles/${id}.png`, slots: [1, 2, 3, 4].map((row) => ({ runes: [perk(id + row)] })) });

  test("trees and their icons survive a restart with no network", async () => {
    const storage = memoryStorage(JSON.stringify(champJson("1.0", [[266, "Aatrox"]])));
    const runesStorage = memoryStorage();
    const icons = memoryIcons();
    const net = fakeNet(["1.0"], {});
    const fetch = async (url: string) => (url.endsWith("runesReforged.json") ? { ok: true, json: async () => [rawTree(8000), rawTree(8100)], text: async () => "" } : net.fetch(url));
    const first = new ChampionDirectory({ storage, runesStorage, fetch, icons: icons.store });
    await first.start();
    await first.refresh();
    expect(first.getSnapshot().runes![0]!.icon).toBe("file:///icons/1.0_perk-images-Styles-8000.png");

    net.setOffline(true);
    const second = new ChampionDirectory({ storage, runesStorage, fetch: net.fetch, icons: icons.store });
    await second.start();
    const { runes, icons: saved } = second.getSnapshot();
    expect(runes![1]!.slots[0]![0]!.icon).toBe("file:///icons/1.0_perk-images-Styles-8101.png");
    expect(runeImageUrl(runes![1]!.icon)).toBe(runes![1]!.icon);
    expect(spellIconUrl("1.0", SPELLS[0]!, saved)).toBe("file:///icons/1.0_SummonerFlash.png");
    expect(shardImageUrl(SHARD_ROWS[0]![0]!, saved)).toBe("file:///icons/1.0_StatModsAdaptiveForceIcon.png");
    expect(saved[clientIconKey(roleIconUrl("jungle")!)]).toBe("file:///icons/1.0_position-jungle.svg");
    expect(saved[clientIconKey(CHECK_ICON)]).toBe("file:///icons/1.0_check_mask.png");
  });
});

describe("roles", () => {
  const script = (lanes: Record<string, Record<string, unknown>>) => `(()=>{var O=[,O=>{O.exports=JSON.parse('${JSON.stringify(lanes)}')}]})();`;
  const lanes = { SUPPORT: { "5": 0.1 }, JUNGLE: { "5": 0.2 }, MIDDLE: { "805": 0.03, "266": 0.01 }, TOP: { "266": 0.05, x: 1, "7": 0 }, BOTTOM: { "22": 0.04 } };

  test("parse: lanes each champion is played in; junk skipped", () => {
    expect(parseRoles(script(lanes))).toEqual({ 5: ["jungle", "utility"], 22: ["bottom"], 266: ["top", "middle"], 805: ["middle"] });
  });

  test("parse: a script without all five lanes is null", () => {
    const { SUPPORT: _, ...rest } = lanes;
    expect(parseRoles(script(rest))).toBeNull();
    expect(parseRoles("nope")).toBeNull();
  });

  test("fresh roles replace the cached ones; an unreadable script keeps them", async () => {
    const rolesStorage = memoryStorage(JSON.stringify({ 266: ["top"] }));
    const net = fakeNet([], {});
    let body = "changed";
    const fetch = async (url: string) => (url === ROLES_URL ? { ok: true, json: async () => null, text: async () => body } : net.fetch(url));
    const dir = new ChampionDirectory({ storage: memoryStorage(), rolesStorage, fetch });
    await dir.start();
    await dir.refresh();
    await settle();
    expect(dir.getSnapshot().roles).toEqual({ 266: ["top"] });

    body = script(lanes);
    await dir.refresh();
    await settle();
    expect(dir.getSnapshot().roles?.[805]).toEqual(["middle"]);
    expect(JSON.parse(rolesStorage.text!)[805]).toEqual(["middle"]);
  });
});
