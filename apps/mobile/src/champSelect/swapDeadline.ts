import { SWAP_TIMEOUT_MS, type Swap } from "@mental-illness/protocol";

const deadlines = new WeakMap<Swap, number>();

// msLeft is as of when the swap arrived, so it is pinned to the clock once; a sheet opened later reads the same deadline.
export function swapDeadline(swap: Swap): number {
  let endAt = deadlines.get(swap);
  if (endAt === undefined) {
    endAt = Date.now() + (swap.msLeft ?? SWAP_TIMEOUT_MS);
    deadlines.set(swap, endAt);
  }
  return endAt;
}
