import { CLIENT_ICONS, clientIconKey } from "../champSelect/clientIcons";
import { fetchRuneTrees, parseRuneTrees, runeImageUrl, SHARD_ROWS, shardImageUrl, type RuneTree } from "../runes/runes";
import { SPELLS, spellIconUrl } from "../spells/spells";
import { fetchRoles, type ChampionRoles } from "./roles";
import { championIconUrl, fetchChampions, fetchLatestVersion, parseChampions, type Champion, type ChampionData } from "./ddragon";

export type CacheStorage = { read(): Promise<string | null>; write(text: string): Promise<void> };
type FetchFn = (url: string) => Promise<{ ok: boolean; json(): Promise<unknown>; text(): Promise<string> }>;

export type IconStore = {
  list(): Promise<{ name: string; uri: string }[]>;
  // Must leave nothing under `name` if the download fails.
  save(url: string, name: string): Promise<string>;
  remove(name: string): Promise<void>;
};

// `version` is the Data Dragon version the file was downloaded from; its name is `<version>_<icon>`.
type SavedIcon = { version: string; name: string; uri: string };

const ICON_DOWNLOADS_AT_ONCE = 8;

export type DirectorySnapshot = {
  data: ChampionData | null;
  // True while a background refresh runs, so the UI can show a small hint without blocking anything.
  refreshing: boolean;
  // Bumps every time `data` is replaced, so listeners can tell a swap from a no-op.
  revision: number;
  // Which lanes each champion is played in; null until the first fetch (or cache read) succeeds.
  roles: ChampionRoles | null;
  runes: RuneTree[] | null;
  // Icons saved on the phone, by file name. Champion and rune icons are already filled into `data` and `runes`.
  icons: Readonly<Record<string, string>>;
};

export type DirectoryOptions = {
  storage: CacheStorage;
  // Where the reduced champion-to-lanes map is kept. Without it, no role data is loaded.
  rolesStorage?: CacheStorage;
  // Where the rune trees are kept. Without it, no runes are loaded.
  runesStorage?: CacheStorage;
  fetch: FetchFn;
  // Keeps every champion, rune, spell and client icon on the phone. Without it, icons are loaded from the network as they are shown.
  icons?: IconStore;
  now?: () => number;
  // Minimum gap between refreshes asked for by unknown champion ids, so a bad id cannot cause a request loop.
  unknownRefreshGapMs?: number;
};

// Champion names, rune trees and icons. Launch renders from the disk cache straight away and never waits on the network;
// a background refresh swaps in newer data when Data Dragon has a newer version.
export class ChampionDirectory {
  private snapshot: DirectorySnapshot = { data: null, refreshing: false, revision: 0, roles: null, runes: null, icons: {} };
  private readonly listeners = new Set<() => void>();
  private inFlight: Promise<void> | null = null;
  private lastUnknownRefresh = -Infinity;
  private readonly savedIcons = new Map<string, SavedIcon>();
  // The rune trees as Data Dragon has them; the snapshot's copy points at the saved icons.
  private runeData: { version: string; trees: RuneTree[] } | null = null;
  private readonly now: () => number;
  private readonly gap: number;

  constructor(private readonly options: DirectoryOptions) {
    this.now = options.now ?? Date.now;
    this.gap = options.unknownRefreshGapMs ?? 60_000;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): DirectorySnapshot => this.snapshot;

  // Cache first, then refresh in the background. Resolves once the cache is read; the refresh is not awaited.
  async start(): Promise<void> {
    try {
      for (const { name, uri } of (await this.options.icons?.list()) ?? []) {
        const split = name.indexOf("_");
        if (split > 0) this.savedIcons.set(name.slice(split + 1), { version: name.slice(0, split), name, uri });
      }
    } catch {
      // Unreadable icons are downloaded again.
    }
    this.set({ icons: this.savedUris() });
    try {
      const cached = await this.options.storage.read();
      const data = cached ? parseChampions(JSON.parse(cached)) : null;
      if (data && !this.snapshot.data) this.set({ data: this.withSavedIcons(data) });
    } catch {
      // A missing or corrupt cache just means starting empty.
    }
    try {
      const cached = await this.options.rolesStorage?.read();
      if (cached && !this.snapshot.roles) this.set({ roles: JSON.parse(cached) as ChampionRoles });
    } catch {
      // Same as above: start without roles.
    }
    try {
      const cached = await this.options.runesStorage?.read();
      const stored = cached ? (JSON.parse(cached) as { version: string; trees: unknown }) : null;
      const trees = stored ? parseRuneTrees(stored.trees) : null;
      if (stored && trees && !this.runeData) this.setRunes({ version: stored.version, trees });
    } catch {
      // And without runes.
    }
    void this.refresh();
  }

  lookup(id: number): Champion | undefined {
    return this.snapshot.data?.champions[id];
  }

  iconUrl(id: number): string | null {
    const { data } = this.snapshot;
    const champion = data?.champions[id];
    return data && champion ? championIconUrl(data.version, champion) : null;
  }

  // The agent sent champion ids. If any are missing from our data, try one refresh (throttled).
  noteIds(ids: readonly number[]): void {
    const { data } = this.snapshot;
    if (!ids.some((id) => !data?.champions[id])) return;
    const at = this.now();
    if (at - this.lastUnknownRefresh < this.gap) return;
    this.lastUnknownRefresh = at;
    void this.refresh();
  }

  refresh(): Promise<void> {
    this.inFlight ??= this.doRefresh().finally(() => {
      this.inFlight = null;
    });
    return this.inFlight;
  }

  private async doRefresh(): Promise<void> {
    this.set({ refreshing: true });
    void this.refreshRoles();
    try {
      const latest = await fetchLatestVersion(this.options.fetch);
      if (latest && latest !== this.snapshot.data?.version) {
        const fresh = await fetchChampions(this.options.fetch, latest);
        if (fresh) {
          this.set({ data: this.withSavedIcons(fresh) });
          await this.options.storage.write(JSON.stringify({ version: fresh.version, data: toRaw(fresh) })).catch(() => {});
        }
      }
    } catch {
      // Offline or Data Dragon is slow: keep what we have and try again on the next launch.
    } finally {
      this.set({ refreshing: false });
    }
    await this.refreshRunes();
    await this.saveIcons();
  }

  // Old trees stay in use until the new version's have arrived.
  private async refreshRunes(): Promise<void> {
    const { runesStorage } = this.options;
    const version = this.snapshot.data?.version;
    if (!runesStorage || !version || this.runeData?.version === version) return;
    try {
      const trees = await fetchRuneTrees(this.options.fetch, version);
      if (!trees) return;
      this.setRunes({ version, trees });
      await runesStorage.write(JSON.stringify({ version, trees: toRawTrees(trees) })).catch(() => {});
    } catch {
      // Offline: keep the cached trees.
    }
  }

  private setRunes(runeData: { version: string; trees: RuneTree[] }): void {
    this.runeData = runeData;
    this.set({ runes: this.withSavedRuneIcons(runeData.trees) });
  }

  private withSavedRuneIcons(trees: RuneTree[]): RuneTree[] {
    const local = <T extends { icon: string }>(entry: T): T => ({ ...entry, icon: this.savedIcons.get(runeKey(entry.icon))?.uri ?? entry.icon });
    return trees.map((tree) => ({ ...local(tree), slots: tree.slots.map((slot) => slot.map(local)) }));
  }

  private savedUris(): Record<string, string> {
    return Object.fromEntries([...this.savedIcons].map(([key, icon]) => [key, icon.uri]));
  }

  // Every icon there is to keep, by the file name it is saved under.
  private wantedIcons(data: ChampionData): Map<string, string> {
    const wanted = new Map<string, string>();
    for (const url of CLIENT_ICONS) wanted.set(clientIconKey(url), url);
    for (const c of Object.values(data.champions)) wanted.set(c.icon, championIconUrl(data.version, { ...c, localIcon: undefined }));
    for (const spell of SPELLS) wanted.set(`${spell.image}.png`, spellIconUrl(data.version, spell));
    for (const shard of SHARD_ROWS.flat()) wanted.set(`${shard.image}.png`, shardImageUrl(shard));
    for (const tree of this.runeData?.trees ?? []) {
      for (const { icon } of [tree, ...tree.slots.flat()]) wanted.set(runeKey(icon), runeImageUrl(icon));
    }
    return wanted;
  }

  private withSavedIcons(data: ChampionData): ChampionData {
    const champions: Record<number, Champion> = {};
    for (const c of Object.values(data.champions)) champions[c.id] = { ...c, localIcon: this.savedIcons.get(c.icon)?.uri };
    return { version: data.version, champions };
  }

  // Downloads whatever is missing or from an older version. An old copy stays in use until its replacement is on disk, and
  // anything that fails is retried by the next refresh.
  private async saveIcons(): Promise<void> {
    const { icons } = this.options;
    const { data } = this.snapshot;
    if (!icons || !data) return;
    const queue = [...this.wantedIcons(data)].filter(([key]) => this.savedIcons.get(key)?.version !== data.version);
    let saved = false;
    const worker = async () => {
      for (let next = queue.pop(); next; next = queue.pop()) {
        const [key, url] = next;
        const name = `${data.version}_${key}`;
        const old = this.savedIcons.get(key);
        try {
          const uri = await icons.save(url, name);
          this.savedIcons.set(key, { version: data.version, name, uri });
          saved = true;
          if (old) await icons.remove(old.name);
        } catch {
          // Keep going: one bad icon must not stop the rest.
        }
      }
    };
    await Promise.all(Array.from({ length: ICON_DOWNLOADS_AT_ONCE }, worker));
    // One swap at the end, so the screens rerender once and not once per icon.
    if (!saved || !this.snapshot.data) return;
    this.set({ data: this.withSavedIcons(this.snapshot.data), runes: this.runeData && this.withSavedRuneIcons(this.runeData.trees), icons: this.savedUris() });
  }

  // Independent of the champion data: a failure here must not stop the champions from refreshing.
  private async refreshRoles(): Promise<void> {
    const { rolesStorage } = this.options;
    if (!rolesStorage) return;
    try {
      const roles = await fetchRoles(this.options.fetch);
      if (!roles) return;
      this.set({ roles });
      await rolesStorage.write(JSON.stringify(roles)).catch(() => {});
    } catch {
      // Offline: keep the cached roles.
    }
  }

  private set(patch: Partial<Omit<DirectorySnapshot, "revision">>): void {
    const swapped = "data" in patch && patch.data !== this.snapshot.data;
    this.snapshot = {
      ...this.snapshot,
      ...patch,
      revision: swapped ? this.snapshot.revision + 1 : this.snapshot.revision,
    };
    for (const listener of [...this.listeners]) listener();
  }
}

// Rune icons are paths with folders in them; a saved file name cannot have those.
const runeKey = (path: string) => path.replaceAll("/", "-");

const toRawTrees = (trees: RuneTree[]) => trees.map((tree) => ({ ...tree, slots: tree.slots.map((runes) => ({ runes })) }));

// The cache stores the same shape Data Dragon uses, so one parser reads both.
function toRaw(data: ChampionData) {
  const out: Record<string, { key: string; name: string; title: string; image: { full: string } }> = {};
  for (const c of Object.values(data.champions)) out[String(c.id)] = { key: String(c.id), name: c.name, title: c.title, image: { full: c.icon } };
  return out;
}
