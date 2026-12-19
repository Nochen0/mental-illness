export const POSITIONS = ["top", "jungle", "middle", "bottom", "utility"] as const;
export type Position = (typeof POSITIONS)[number];
export type ChampionRoles = Record<number, Position[]>;

type FetchLike = (url: string) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

export const ROLES_URL = "https://cdn.merakianalytics.com/riot/lol/resources/latest/en-US/championrates.json";

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

// Community play-rate data: a lane counts when the champion is played there at all. Anything malformed is skipped.
export function parseRoles(json: unknown): ChampionRoles | null {
  if (!isRecord(json) || !isRecord(json.data)) return null;
  const roles: ChampionRoles = {};
  for (const [key, lanes] of Object.entries(json.data)) {
    const id = Number(key);
    if (!Number.isInteger(id) || !isRecord(lanes)) continue;
    const positions = POSITIONS.filter((p) => {
      const lane = lanes[p.toUpperCase()];
      return isRecord(lane) && typeof lane.playRate === "number" && lane.playRate > 0;
    });
    if (positions.length > 0) roles[id] = positions;
  }
  return Object.keys(roles).length > 0 ? roles : null;
}

export async function fetchRoles(fetchFn: FetchLike): Promise<ChampionRoles | null> {
  const res = await fetchFn(ROLES_URL);
  return res.ok ? parseRoles(await res.json()) : null;
}
