import { LOOPBACK } from "../lcu/rest";
import type { Logger } from "../log";
import type { AgentStore } from "../state/store";

const GAME_PORT = 2999;
const POLL_MS = 1000;
const TAIL_MS = 60_000;

// --debug: what the game's Live Client Data API says while loading, to choose the "match started" signal.
// Only status codes, event names and the game clock are logged, and only when they change, so the lines can be pasted.
export function recordGameApi(store: AgentStore, logger: Logger, { port = GAME_PORT, pollMs = POLL_MS, tailMs = TAIL_MS } = {}) {
  let timer: ReturnType<typeof setInterval> | null = null;
  let inGame = false;
  let answeredAt: number | null = null;
  const last = new Map<string, string>();

  const read = async (name: "eventdata" | "gamestats") => {
    let line: { status?: number; error?: string; events?: string[]; gameTime?: number };
    try {
      // the certificate is self-signed, which is only acceptable because the host is fixed to loopback
      const init = { tls: { rejectUnauthorized: false }, signal: AbortSignal.timeout(3000) };
      const res = await fetch(`https://${LOOPBACK}:${port}/liveclientdata/${name}`, init);
      const body = (await res.json().catch(() => null)) as { Events?: { EventName: string }[]; gameTime?: number } | null;
      line = { status: res.status, events: body?.Events?.map((e) => e.EventName), gameTime: body?.gameTime };
      if (res.ok) answeredAt ??= Date.now();
    } catch (err) {
      line = { error: (err as { code?: string }).code ?? (err as Error).name };
    }
    // the clock moves on every read: a line per 10s of it is enough
    const key = JSON.stringify({ ...line, gameTime: line.gameTime === undefined ? undefined : Math.ceil(line.gameTime / 10) });
    if (!timer || last.get(name) === key) return;
    last.set(name, key);
    logger.info(`game api ${name}`, line);
  };

  const stopPolling = () => {
    if (timer) clearInterval(timer);
    timer = null;
  };

  const evaluate = () => {
    const next = store.current.phase === "InProgress";
    if (next === inGame) return;
    inGame = next;
    stopPolling();
    if (!inGame) return;
    answeredAt = null;
    last.clear();
    logger.info("game api recording: press Enter when the loading screen disappears");
    // not awaited between ticks: a refused connection takes seconds on Windows and would stretch the interval
    timer = setInterval(() => {
      if (answeredAt !== null && Date.now() - answeredAt > tailMs) {
        stopPolling();
        logger.info("game api recording done: copy the 'game api' lines");
        return;
      }
      void read("eventdata");
      void read("gamestats");
    }, pollMs);
  };

  const unsubscribe = store.subscribe(evaluate);
  evaluate();
  return {
    mark: () => logger.info("game api mark: loading screen gone"),
    stop: () => {
      unsubscribe();
      stopPolling();
    },
  };
}
