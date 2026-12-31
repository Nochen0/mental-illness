import type { Session, SessionSnapshot } from "../connection/session";

// a ready check lasts 12 seconds, so a later accept could only hit a different match
const GIVE_UP_MS = 12_000;
const RETRY_MS = 500;

const pending = ({ status, state }: SessionSnapshot): boolean =>
  status.kind === "connected" && state.phase === "ReadyCheck" && state.readyCheck?.playerResponse === "none";

// resolves true once the predicate holds, false at the deadline
function until(session: Session, predicate: (s: SessionSnapshot) => boolean, deadline: number): Promise<boolean> {
  if (predicate(session.getSnapshot())) return Promise.resolve(true);
  return new Promise((resolve) => {
    const done = (value: boolean) => {
      clearTimeout(timer);
      off();
      resolve(value);
    };
    const off = session.subscribe(() => predicate(session.getSnapshot()) && done(true));
    const timer = setTimeout(() => done(false), Math.max(0, deadline - Date.now()));
  });
}

// Accept pressed on a push: the app may only just be starting, so wait for the PC that sent it.
export async function acceptFromPush(session: Session, deviceId: string, timeoutMs = GIVE_UP_MS): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  if (!(await until(session, (s) => s.status.kind !== "starting", deadline))) return false;
  await session.switchTo(deviceId);
  while (Date.now() < deadline) {
    if (!(await until(session, (s) => s.activeId === deviceId && pending(s), deadline))) return false;
    // a socket that died in the background still reads as connected until the command fails
    if ((await session.command({ name: "accept" })).ok) return true;
    await new Promise((r) => setTimeout(r, RETRY_MS));
  }
  return false;
}
