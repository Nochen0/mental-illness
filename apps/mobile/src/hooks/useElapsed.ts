import { useEffect, useState } from "react";

// Seconds since `startedAt` (phone clock); since mount when there is none.
export function useElapsed(startedAt: number | null): number {
  const [mounted] = useState(() => Date.now());
  const start = startedAt ?? mounted;
  const [seconds, setSeconds] = useState(() => Math.max(0, Math.floor((Date.now() - start) / 1000)));
  useEffect(() => {
    const tick = () => setSeconds(Math.max(0, Math.floor((Date.now() - start) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [start]);
  return seconds;
}
