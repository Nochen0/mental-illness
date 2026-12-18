import { PairingPayload } from "@mental-illness/protocol";

// Accepts what the agent's QR carries ({"v":1,"url":"ws://…","secret":"…"}) as scanned text or pasted by hand.
export function parsePairingInput(text: string): PairingPayload | null {
  try {
    const parsed = PairingPayload.safeParse(JSON.parse(text.trim()));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
