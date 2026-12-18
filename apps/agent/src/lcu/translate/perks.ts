import { z } from "zod";
import type { RunePage } from "@mental-illness/protocol";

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
