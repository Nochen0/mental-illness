import { z } from "zod";

const RawQueue = z.object({
  id: z.number().int(),
  queueAvailability: z.string().optional(),
});

// The client's queue list, as queue id -> availability ("Available" when the player can queue for it). Entries that do
// not look like a queue are skipped. Null when nothing in the answer carries an availability, i.e. a shape we do not know.
export function translateQueueAvailability(raw: unknown): Map<number, string> | null {
  if (!Array.isArray(raw)) return null;
  const out = new Map<number, string>();
  for (const entry of raw) {
    const parsed = RawQueue.safeParse(entry);
    if (parsed.success && parsed.data.queueAvailability !== undefined) out.set(parsed.data.id, parsed.data.queueAvailability);
  }
  return out.size > 0 ? out : null;
}
