import { useState } from "react";
import { session } from "../app/services";
import type { SwapKind } from "../champSelect/derive";

const ERRORS: Record<string, string> = {
  swapUnavailable: "That swap is no longer possible.",
  notConnected: "Not connected to your PC.",
};

export type SwapOp = "request" | "cancel" | "accept" | "decline";

export function useSwap() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // True when the client took the request.
  const send = async (kind: SwapKind, op: SwapOp, id: number): Promise<boolean> => {
    setBusy(true);
    setError(null);
    const result = await session.command({ name: "swap", kind, op, id });
    setBusy(false);
    if (!result.ok) setError(ERRORS[result.error] ?? "Couldn't send that. Try again.");
    return result.ok;
  };

  return { busy, error, send };
}
