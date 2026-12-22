import { useEffect, useState } from "react";
import { remainingMs } from "../champSelect/derive";

export function useTimeLeft(endAt: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, []);
  return remainingMs(endAt, now);
}
