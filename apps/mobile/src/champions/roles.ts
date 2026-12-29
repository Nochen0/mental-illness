export const POSITIONS = ["top", "jungle", "middle", "bottom", "utility"] as const;
export type Position = (typeof POSITIONS)[number];
export type ChampionRoles = Record<number, Position[]>;

type FetchLike = (url: string) => Promise<{ ok: boolean; text(): Promise<string> }>;

export const ROLES_URL = "https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-champion-statistics/global/default/rcp-fe-lol-champion-statistics.js";

const CLIENT_LANES: Record<Position, string> = { top: "TOP", jungle: "JUNGLE", middle: "MIDDLE", bottom: "BOTTOM", utility: "SUPPORT" };

// The League client's own play rates. They only ship inside a script, as JSON: {"TOP":{"<champion id>":<rate>}, ...}.
// A missing lane means the script changed shape, so the whole result is dropped and the cached roles stay.
export function parseRoles(script: string): ChampionRoles | null {
  const roles: ChampionRoles = {};
  for (const position of POSITIONS) {
    const lane = new RegExp(`"${CLIENT_LANES[position]}":(\\{"[^{}]*\\})`).exec(script)?.[1];
    if (!lane) return null;
    for (const [key, rate] of Object.entries(JSON.parse(lane) as Record<string, unknown>)) {
      const id = Number(key);
      if (Number.isInteger(id) && typeof rate === "number" && rate > 0) (roles[id] ??= []).push(position);
    }
  }
  return Object.keys(roles).length > 0 ? roles : null;
}

export async function fetchRoles(fetchFn: FetchLike): Promise<ChampionRoles | null> {
  const res = await fetchFn(ROLES_URL);
  return res.ok ? parseRoles(await res.text()) : null;
}
