import { z } from "zod";
import type { Ward } from "@mental-illness/protocol";

// every account has it, whether or not the inventory lists it
const DEFAULT_WARD_ID = 0;

const RawWard = z.object({ id: z.number().int().nonnegative(), name: z.string().default(""), wardImagePath: z.string().min(1) });

const RawItem = z.object({ itemId: z.number().int().nonnegative(), owned: z.boolean().default(true) });

const RawLoadout = z.object({
  id: z.string().min(1),
  loadout: z.record(z.string(), z.unknown()),
});

const RawSlot = z.object({ itemId: z.number().int().nonnegative() });

// the wards I own, in the catalog's order
export function translateWards(catalog: unknown, inventory: unknown): Ward[] | null {
  if (!Array.isArray(catalog) || !Array.isArray(inventory)) return null;
  const owned = new Set([DEFAULT_WARD_ID]);
  for (const entry of inventory) {
    const item = RawItem.safeParse(entry);
    if (item.success && item.data.owned) owned.add(item.data.itemId);
  }
  return catalog.flatMap((entry) => {
    const ward = RawWard.safeParse(entry);
    if (!ward.success || !owned.has(ward.data.id)) return [];
    const { id, name, wardImagePath } = ward.data;
    return [{ id, name, imagePath: wardImagePath }];
  });
}

export function translateAccountLoadout(raw: unknown): { id: string; wardId: number | null } | null {
  const loadout = RawLoadout.safeParse(Array.isArray(raw) ? raw[0] : raw);
  if (!loadout.success) return null;
  const slot = RawSlot.safeParse(loadout.data.loadout.WARD_SKIN_SLOT);
  return { id: loadout.data.id, wardId: slot.success ? slot.data.itemId : null };
}
