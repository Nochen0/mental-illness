import { z } from "zod";
import { RecommendedRunePage as RecommendedRunePageShape, type RecommendedRunePage, type RunePage } from "@mental-illness/protocol";

const RawPage = z.object({
  id: z.number().int(),
  name: z.string().default(""),
  primaryStyleId: z.number().int().default(0),
  subStyleId: z.number().int().default(0),
  selectedPerkIds: z.array(z.number().int()).default([]),
  current: z.boolean().default(false),
  isValid: z.boolean().default(false),
  isEditable: z.boolean().default(false),
});

export function translateRunePage(raw: unknown): RunePage | null {
  const parsed = RawPage.safeParse(raw);
  if (!parsed.success) return null;
  const { current, ...rest } = parsed.data;
  return { ...rest, isCurrent: current };
}

export function translateRunePages(raw: unknown): RunePage[] | null {
  if (!Array.isArray(raw)) return null;
  return raw.flatMap((entry) => {
    const page = translateRunePage(entry);
    return page ? [page] : [];
  });
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const firstOf = (o: Record<string, unknown>, keys: string[]) => keys.map((k) => o[k]).find((v) => v !== undefined);

// perks arrive either as ids or as perk objects that carry an id
const perkIdsOf = (value: unknown): unknown =>
  Array.isArray(value) ? value.map((v) => (isRecord(v) ? v.id : v)) : value;

// "kMana" -> "Mana"
const attributeLabel = (v: unknown): string => (typeof v === "string" ? v.replace(/^k(?=[A-Z])/, "").replace(/([a-z])([A-Z])/g, "$1 $2").trim() : "");

// The client gives recommended pages no name, only descriptors: the keystone's ("Combo Damage") and the primary tree's resource
// attribute ("kMana"). Joined, they read like the summary the client shows.
function summaryOf(entry: Record<string, unknown>): string | null {
  const descriptor = isRecord(entry.keystone) && typeof entry.keystone.recommendationDescriptor === "string" ? entry.keystone.recommendationDescriptor.trim() : "";
  const attribute = attributeLabel(entry.primaryRecommendationAttribute);
  if (descriptor && attribute) return `${descriptor} & ${attribute}`;
  return descriptor || attribute || null;
}

// Field names are tried in turn (the client's own are primaryPerkStyleId, secondaryPerkStyleId and perks as objects); anything
// that does not give two styles and nine perks is dropped.
export function translateRecommendedRunePages(raw: unknown): RecommendedRunePage[] | null {
  if (!Array.isArray(raw)) return null;
  return raw.flatMap((entry) => {
    if (!isRecord(entry)) return [];
    const name = firstOf(entry, ["name", "summary"]);
    const parsed = RecommendedRunePageShape.safeParse({
      name: typeof name === "string" && name.trim() ? name.trim() : summaryOf(entry),
      primaryStyleId: firstOf(entry, ["primaryStyleId", "primaryPerkStyleId"]),
      subStyleId: firstOf(entry, ["subStyleId", "secondaryPerkStyleId", "subPerkStyleId"]),
      selectedPerkIds: perkIdsOf(firstOf(entry, ["selectedPerkIds", "perkIds", "perks"])),
    });
    return parsed.success ? [parsed.data] : [];
  });
}
