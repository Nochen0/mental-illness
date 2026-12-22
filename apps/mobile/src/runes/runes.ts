import { DDRAGON } from "../champions/ddragon";

export type RunePerk = { id: number; name: string; icon: string };
// slots[0] holds the keystones, the rest are the three minor rows
export type RuneTree = { id: number; name: string; icon: string; slots: RunePerk[][] };

// 4 primary perks, 2 secondary perks, 3 stat shards: the order the client uses
export type RuneDraft = { primaryStyleId: number; subStyleId: number; perkIds: readonly number[] };

export const PERK_COUNT = 9;
export const PRIMARY_COUNT = 4;
export const SECONDARY_END = 6;

export type Shard = { id: number; name: string; image: string };
// one list per shard row; the image names are Data Dragon's
export const SHARD_ROWS: readonly (readonly Shard[])[] = [
  [
    { id: 5008, name: "Adaptive Force", image: "StatModsAdaptiveForceIcon" },
    { id: 5005, name: "Attack Speed", image: "StatModsAttackSpeedIcon" },
    { id: 5007, name: "Ability Haste", image: "StatModsCDRScalingIcon" },
  ],
  [
    { id: 5008, name: "Adaptive Force", image: "StatModsAdaptiveForceIcon" },
    { id: 5010, name: "Move Speed", image: "StatModsMovementSpeedIcon" },
    { id: 5001, name: "Health Scaling", image: "StatModsHealthScalingIcon" },
  ],
  [
    { id: 5011, name: "Health", image: "StatModsHealthPlusIcon" },
    { id: 5013, name: "Tenacity and Slow Resist", image: "StatModsTenacityIcon" },
    { id: 5001, name: "Health Scaling", image: "StatModsHealthScalingIcon" },
  ],
];

export const TREE_COLORS: Record<number, string> = { 8100: "#e5383b", 8000: "#d9a441", 8200: "#7f8cff", 8400: "#4fb56f", 8300: "#3fb8c6" };
export const FALLBACK_TREE_COLOR = "#8d8d96";
export const SHARD_RING = "#c8aa6e";

// A tree loaded from the phone already holds `file:` paths in place of Data Dragon's.
export const runeImageUrl = (path: string): string => (path.startsWith("file:") ? path : `${DDRAGON}/cdn/img/${path}`);
export const shardImageUrl = (shard: Shard, saved?: Readonly<Record<string, string>>): string => saved?.[`${shard.image}.png`] ?? runeImageUrl(`perk-images/StatMods/${shard.image}.png`);

type FetchLike = (url: string) => Promise<{ ok: boolean; json(): Promise<unknown> }>;
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

function parsePerk(raw: unknown): RunePerk | null {
  if (!isRecord(raw) || !Number.isInteger(raw.id) || typeof raw.name !== "string" || typeof raw.icon !== "string") return null;
  return { id: raw.id as number, name: raw.name, icon: raw.icon };
}

// Data Dragon is not ours: a tree that does not look right is skipped, and a tree without a keystone row and three minor rows is too.
export function parseRuneTrees(json: unknown): RuneTree[] | null {
  if (!Array.isArray(json)) return null;
  const trees = json.flatMap((raw): RuneTree[] => {
    if (!isRecord(raw) || !Number.isInteger(raw.id) || typeof raw.name !== "string" || typeof raw.icon !== "string" || !Array.isArray(raw.slots)) return [];
    const slots = raw.slots.map((slot) => (isRecord(slot) && Array.isArray(slot.runes) ? slot.runes.flatMap((r) => parsePerk(r) ?? []) : []));
    if (slots.length !== 4 || slots.some((s) => s.length === 0)) return [];
    return [{ id: raw.id as number, name: raw.name, icon: raw.icon, slots }];
  });
  return trees.length > 1 ? trees : null;
}

export async function fetchRuneTrees(fetchFn: FetchLike, version: string): Promise<RuneTree[] | null> {
  const res = await fetchFn(`${DDRAGON}/cdn/${version}/data/en_US/runesReforged.json`);
  return res.ok ? parseRuneTrees(await res.json()) : null;
}

export const treeById = (trees: readonly RuneTree[], id: number): RuneTree | undefined => trees.find((t) => t.id === id);

export function perkIndex(trees: readonly RuneTree[]): Map<number, RunePerk> {
  const map = new Map<number, RunePerk>();
  for (const tree of trees) for (const slot of tree.slots) for (const perk of slot) map.set(perk.id, perk);
  return map;
}

const withPerks = (draft: RuneDraft, patch: (perks: number[]) => void, fields: Partial<RuneDraft> = {}): RuneDraft => {
  const perkIds = [...draft.perkIds];
  patch(perkIds);
  return { ...draft, ...fields, perkIds };
};

const firstOfRows = (tree: RuneTree, rows: number[]): number[] => rows.map((r) => tree.slots[r]![0]!.id);

// A new primary tree resets the four primary perks to each row's first. If it is the current secondary tree, the secondary moves to another tree.
export function setPrimary(draft: RuneDraft, trees: readonly RuneTree[], id: number): RuneDraft {
  const tree = treeById(trees, id);
  if (!tree || id === draft.primaryStyleId) return draft;
  const next = withPerks(draft, (p) => p.splice(0, PRIMARY_COUNT, ...firstOfRows(tree, [0, 1, 2, 3])), { primaryStyleId: id });
  if (next.subStyleId !== id) return next;
  const other = trees.find((t) => t.id !== id);
  return other ? setSub(next, trees, other.id, true) : next;
}

export function setSub(draft: RuneDraft, trees: readonly RuneTree[], id: number, force = false): RuneDraft {
  const tree = treeById(trees, id);
  if (!tree || id === draft.primaryStyleId || (id === draft.subStyleId && !force)) return draft;
  return withPerks(draft, (p) => p.splice(PRIMARY_COUNT, 2, ...firstOfRows(tree, [1, 2])), { subStyleId: id });
}

const rowOf = (tree: RuneTree, perkId: number): number => tree.slots.findIndex((slot) => slot.some((p) => p.id === perkId));

// Primary perks replace the one in their row. A secondary perk replaces the one in its row, and a third secondary row drops the oldest pick.
export function pickPerk(draft: RuneDraft, trees: readonly RuneTree[], perkId: number): RuneDraft {
  const primary = treeById(trees, draft.primaryStyleId);
  const sub = treeById(trees, draft.subStyleId);
  if (!primary || !sub) return draft;
  const primaryRow = rowOf(primary, perkId);
  if (primaryRow >= 0) return withPerks(draft, (p) => void (p[primaryRow] = perkId));
  const subRow = rowOf(sub, perkId);
  if (subRow < 1 || draft.perkIds.slice(PRIMARY_COUNT, SECONDARY_END).includes(perkId)) return draft;
  return withPerks(draft, (p) => {
    const [first, second] = [p[PRIMARY_COUNT]!, p[PRIMARY_COUNT + 1]!];
    if (rowOf(sub, first) === subRow) p[PRIMARY_COUNT] = perkId;
    else if (rowOf(sub, second) === subRow) p[PRIMARY_COUNT + 1] = perkId;
    else [p[PRIMARY_COUNT], p[PRIMARY_COUNT + 1]] = [second, perkId];
  });
}

export const pickShard = (draft: RuneDraft, row: number, shardId: number): RuneDraft =>
  SHARD_ROWS[row]?.some((s) => s.id === shardId) ? withPerks(draft, (p) => void (p[SECONDARY_END + row] = shardId)) : draft;

export const sameDraft = (a: RuneDraft, b: RuneDraft): boolean =>
  a.primaryStyleId === b.primaryStyleId && a.subStyleId === b.subStyleId && a.perkIds.length === b.perkIds.length && a.perkIds.every((id, i) => id === b.perkIds[i]);
