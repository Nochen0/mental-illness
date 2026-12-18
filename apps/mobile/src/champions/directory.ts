import { championIconUrl, fetchChampions, fetchLatestVersion, parseChampions, type Champion, type ChampionData } from "./ddragon";

export type CacheStorage = { read(): Promise<string | null>; write(text: string): Promise<void> };
type FetchFn = Parameters<typeof fetchLatestVersion>[0];

export type DirectorySnapshot = {
  data: ChampionData | null;
  // True while a background refresh runs, so the UI can show a small hint without blocking anything.
  refreshing: boolean;
  // Bumps every time `data` is replaced, so listeners can tell a swap from a no-op.
  revision: number;
};

export type DirectoryOptions = {
  storage: CacheStorage;
  fetch: FetchFn;
  now?: () => number;
  // Minimum gap between refreshes asked for by unknown champion ids, so a bad id cannot cause a request loop.
  unknownRefreshGapMs?: number;
};

// Champion names and icons. Launch renders from the disk cache straight away and never waits on the network;
// a background refresh swaps in newer data when Data Dragon has a newer version.
export class ChampionDirectory {
  private snapshot: DirectorySnapshot = { data: null, refreshing: false, revision: 0 };
  private readonly listeners = new Set<() => void>();
  private inFlight: Promise<void> | null = null;
  private lastUnknownRefresh = -Infinity;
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
      const cached = await this.options.storage.read();
      const data = cached ? parseChampions(JSON.parse(cached)) : null;
      if (data && !this.snapshot.data) this.set({ data });
    } catch {
      // A missing or corrupt cache just means starting empty.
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
    try {
      const latest = await fetchLatestVersion(this.options.fetch);
      if (!latest || latest === this.snapshot.data?.version) return;
      const fresh = await fetchChampions(this.options.fetch, latest);
      if (!fresh) return;
      this.set({ data: fresh });
      await this.options.storage.write(JSON.stringify({ version: fresh.version, data: toRaw(fresh) })).catch(() => {});
    } catch {
      // Offline or Data Dragon is slow: keep what we have and try again on the next launch.
    } finally {
      this.set({ refreshing: false });
    }
  }

  private set(patch: Partial<Pick<DirectorySnapshot, "data" | "refreshing">>): void {
    const swapped = "data" in patch && patch.data !== this.snapshot.data;
    this.snapshot = {
      ...this.snapshot,
      ...patch,
      revision: swapped ? this.snapshot.revision + 1 : this.snapshot.revision,
    };
    for (const listener of [...this.listeners]) listener();
  }
}

// The cache stores the same shape Data Dragon uses, so one parser reads both.
function toRaw(data: ChampionData) {
  const out: Record<string, { key: string; name: string; title: string; image: { full: string } }> = {};
  for (const c of Object.values(data.champions)) out[String(c.id)] = { key: String(c.id), name: c.name, title: c.title, image: { full: c.icon } };
  return out;
}
