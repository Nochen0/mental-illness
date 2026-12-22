import { z } from "zod";
import type { Skin } from "@mental-illness/protocol";

const common = {
  id: z.number().int().positive(),
  name: z.string().default(""),
  unlocked: z.boolean().default(false),
  disabled: z.boolean().default(false),
};

const RawChroma = z.object({ ...common, colors: z.array(z.string()).default([]) });

const RawSkin = z.object({ ...common, championId: z.number().int(), childSkins: z.array(z.unknown()).default([]) });

const usable = (s: { unlocked: boolean; disabled: boolean }) => s.unlocked && !s.disabled;

export function translateSkins(raw: unknown, championId: number): Skin[] | null {
  if (!Array.isArray(raw)) return null;
  return raw.flatMap((entry) => {
    const skin = RawSkin.safeParse(entry);
    if (!skin.success || skin.data.championId !== championId) return [];
    const chromas = skin.data.childSkins.flatMap((child) => {
      const chroma = RawChroma.safeParse(child);
      if (!chroma.success) return [];
      const { id, name, colors } = chroma.data;
      return [{ id, name, unlocked: usable(chroma.data), colors }];
    });
    return [{ id: skin.data.id, name: skin.data.name, unlocked: usable(skin.data), chromas }];
  });
}
