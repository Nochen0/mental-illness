import { useRef, useSyncExternalStore } from "react";
import { session } from "../app/services";
import type { SessionSnapshot } from "../connection/session";

// Subscribes to one slice of the session. The selector must return primitives or objects taken from the
// state (which keep their identity when unchanged), so a component only rerenders when its slice changes.
export function useSessionSelector<T>(selector: (snapshot: SessionSnapshot) => T): T {
  const lastSnapshot = useRef<SessionSnapshot | null>(null);
  const lastValue = useRef<T | undefined>(undefined);
  const get = (): T => {
    const snapshot = session.getSnapshot();
    if (lastSnapshot.current === snapshot) return lastValue.current as T;
    const next = selector(snapshot);
    lastSnapshot.current = snapshot;
    if (lastValue.current === undefined || !Object.is(lastValue.current, next)) lastValue.current = next;
    return lastValue.current as T;
  };
  return useSyncExternalStore(session.subscribe, get);
}
