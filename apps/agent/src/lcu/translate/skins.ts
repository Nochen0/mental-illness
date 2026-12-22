import { z } from "zod";
import type { Skin } from "@mental-illness/protocol";

const Id = z.object({ id: z.number().int().positive() });

const RawSkin = Id.extend({
  championId: z.number().int(),
  name: z.string().default(""),
  unlocked: z.boolean().default(false),
  disabled: z.boolean().default(false),
  childSkins: z.array(z.unknown()).default([]),
});

export function translateSkins(raw: unknown, championId: number): Skin[] | null {
  if (!Array.isArray(raw)) return null;
  return raw.flatMap((entry) => {
    const skin = RawSkin.safeParse(entry);
    if (!skin.success || skin.data.championId !== championId) return [];
    const chromaIds = skin.data.childSkins.flatMap((child) => {
      const chroma = Id.safeParse(child);
      return chroma.success ? [chroma.data.id] : [];
    });
    return [{ id: skin.data.id, name: skin.data.name, unlocked: skin.data.unlocked && !skin.data.disabled, chromaIds }];
  });
}
