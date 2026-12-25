import { useEffect, useRef, useState } from "react";

const RAPID_GAP_MS = 300;

// Splash art isn't cached, so taps in quick succession must not each load one. The result is the wanted art or nothing,
// never an earlier champion's: a single change passes at once, a rapid one once the changes stop.
export function useSettledArt(url: string | null): string | null {
  const [settled, setSettled] = useState(url);
  const changedAt = useRef(0);
  const previous = useRef(url);
  useEffect(() => {
    if (previous.current === url) return;
    previous.current = url;
    const rapid = Date.now() - changedAt.current < RAPID_GAP_MS;
    changedAt.current = Date.now();
    if (!rapid) {
      setSettled(url);
      return;
    }
    const timer = setTimeout(() => setSettled(url), RAPID_GAP_MS);
    return () => clearTimeout(timer);
  }, [url]);
  return settled === url ? url : null;
}
