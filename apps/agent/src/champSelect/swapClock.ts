import { SWAP_TIMEOUT_MS, type ChampSelect, type Swap } from "@mental-illness/protocol";

const LISTS = ["trades", "pickOrderSwaps", "positionSwaps"] as const;

// The session says a swap is pending but not since when, so the agent notes when it first saw each one.
export class SwapClock {
  private startedAt = new Map<string, number>();

  constructor(private readonly now: () => number = Date.now) {}

  stamp(cs: ChampSelect | null): ChampSelect | null {
    const pending = new Map<string, number>();
    if (!cs?.supported) {
      this.startedAt = pending;
      return cs;
    }
    const stamped = { ...cs };
    for (const list of LISTS) {
      stamped[list] = cs[list].map((swap): Swap => {
        if (swap.state !== "sent" && swap.state !== "received") return swap;
        const key = `${list}:${swap.id}:${swap.state}`;
        const start = this.startedAt.get(key) ?? this.now();
        pending.set(key, start);
        return { ...swap, msLeft: Math.max(0, SWAP_TIMEOUT_MS - (this.now() - start)) };
      });
    }
    this.startedAt = pending;
    return stamped;
  }
}
