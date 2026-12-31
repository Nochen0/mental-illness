import type { Session } from "../connection/session";

export type PushWanted = { matchFound: boolean; gameStarted: boolean };

export type PushSource = {
  // null when the token cannot be had right now, e.g. no internet
  token: () => Promise<string | null>;
  wanted: () => PushWanted;
  onWantedChange: (listener: () => void) => () => void;
};

// Tells the connected PC what to push to this phone: after every connect, and when a toggle changes.
export function keepPushRegistered(session: Session, source: PushSource): () => void {
  // what the current connection was last told
  let told: string | null = null;
  let busy = false;
  let stopped = false;

  const sync = async (): Promise<void> => {
    const { status, activeId } = session.getSnapshot();
    if (status.kind !== "connected") {
      told = null;
      return;
    }
    const wanted = source.wanted();
    const key = `${activeId}|${wanted.matchFound}|${wanted.gameStarted}`;
    if (busy || stopped || key === told) return;
    busy = true;
    let ok = false;
    const enabled = wanted.matchFound || wanted.gameStarted;
    const token = enabled ? await source.token().catch(() => null) : null;
    // the PC may have changed while the token was fetched
    if ((!enabled || token) && !stopped && session.getSnapshot().activeId === activeId) {
      ok = (await session.command({ name: "setPush", token, ...wanted })).ok;
    }
    busy = false;
    // a failure is retried on the next connect or toggle, not on every state update
    told = key;
    const now = source.wanted();
    const moved = session.getSnapshot().activeId !== activeId || now.matchFound !== wanted.matchFound || now.gameStarted !== wanted.gameStarted;
    if (moved || (!ok && session.getSnapshot().status.kind !== "connected")) {
      told = null;
      void sync();
    }
  };

  const offSession = session.subscribe(() => void sync());
  const offWanted = source.onWantedChange(() => void sync());
  void sync();
  return () => {
    stopped = true;
    offSession();
    offWanted();
  };
}
