import { useEffect, useMemo, useState } from "react";
import { remainingMs } from "../champSelect/derive";

// Counts down locally between agent updates. Every new msLeft from the agent resets the target.
export function useCountdown(msLeft: number): number {
  const endAt = useMemo(() => Date.now() + msLeft, [msLeft]);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  return remainingMs(endAt, Math.max(now, endAt - msLeft));
}
