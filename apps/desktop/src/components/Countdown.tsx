import { useEffect, useState } from "react";

const remaining = (until: number) => Math.max(0, Math.ceil((until - Date.now()) / 1000));

export function Countdown({ until }: { until: number }) {
  const [, tick] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const left = remaining(until);
  return <>{left ? `expires in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "expired"}</>;
}
