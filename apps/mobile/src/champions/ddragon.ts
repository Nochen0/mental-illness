export const DDRAGON = "https://ddragon.leagueoflegends.com";

// `localIcon` is the copy of the icon saved on the phone, once there is one.
export type Champion = { id: number; name: string; icon: string; title: string; localIcon?: string };
export type ChampionData = { version: string; champions: Record<number, Champion> };

type FetchLike = (url: string) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

export function parseVersions(json: unknown): string | null {
  if (!Array.isArray(json)) return null;
  const first = json[0];
  return typeof first === "string" && first.length > 0 ? first : null;
}

// Data Dragon is not ours, so anything that does not look right is skipped instead of failing the whole file.
export function parseChampions(json: unknown): ChampionData | null {
  if (!isRecord(json) || typeof json.version !== "string" || !isRecord(json.data)) return null;
  const champions: Record<number, Champion> = {};
  for (const entry of Object.values(json.data)) {
    if (!isRecord(entry) || !isRecord(entry.image)) continue;
    const id = Number(entry.key);
    const { name } = entry;
    const { full } = entry.image;
    if (!Number.isInteger(id) || typeof name !== "string" || typeof full !== "string") continue;
    champions[id] = { id, name, icon: full, title: typeof entry.title === "string" ? entry.title : "" };
  }
  return Object.keys(champions).length > 0 ? { version: json.version, champions } : null;
}

export const championIconUrl = (version: string, champion: Champion) =>
  champion.localIcon ?? `${DDRAGON}/cdn/${version}/img/champion/${champion.icon}`;

export async function fetchLatestVersion(fetchFn: FetchLike): Promise<string | null> {
  const res = await fetchFn(`${DDRAGON}/api/versions.json`);
  return res.ok ? parseVersions(await res.json()) : null;
}

export async function fetchChampions(fetchFn: FetchLike, version: string): Promise<ChampionData | null> {
  const res = await fetchFn(`${DDRAGON}/cdn/${version}/data/en_US/champion.json`);
  return res.ok ? parseChampions(await res.json()) : null;
}

// Skin 0 is the default splash. Skin support later only needs a different number here.
export const championSplashUrl = (champion: Champion, skin = 0) =>
  `${DDRAGON}/cdn/img/champion/splash/${champion.icon.replace(/\.png$/, "")}_${skin}.jpg`;

// Wide portrait crop used on player cards.
export const championCenteredUrl = (champion: Champion, skin = 0) =>
  `${DDRAGON}/cdn/img/champion/centered/${champion.icon.replace(/\.png$/, "")}_${skin}.jpg`;

// Tall portrait, as on the loading screen.
export const championLoadingUrl = (champion: Champion, skin = 0) =>
  `${DDRAGON}/cdn/img/champion/loading/${champion.icon.replace(/\.png$/, "")}_${skin}.jpg`;
