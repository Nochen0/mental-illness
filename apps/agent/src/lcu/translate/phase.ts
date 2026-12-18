import { Phase } from "@mental-illness/protocol";

export function translatePhase(raw: unknown): Phase | null {
  const parsed = Phase.safeParse(raw);
  return parsed.success ? parsed.data : null;
}
