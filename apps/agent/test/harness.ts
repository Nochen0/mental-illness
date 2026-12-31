import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AgentState, PhoneClient, ServerMessage, StateEvent } from "@mental-illness/protocol";
import { LcuConnection } from "../src/lcu/connection";
import { silentLogger } from "../src/log";
import { realPlatform } from "../src/platform/real";
import { AgentStore } from "../src/state/store";
import { MockLcu, type MockOptions } from "../mock/server";

export function untilState(store: AgentStore, predicate: (s: AgentState) => boolean, timeoutMs = 3000): Promise<AgentState> {
  if (predicate(store.current)) return Promise.resolve(store.current);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      off();
      reject(new Error(`state never matched; last: ${JSON.stringify({ ...store.current, champSelect: store.current.champSelect && "..." })}`));
    }, timeoutMs);
    const off = store.subscribe((_, next) => {
      if (!predicate(next)) return;
      clearTimeout(timer);
      off();
      resolve(next);
    });
  });
}

export function record(phone: PhoneClient): ServerMessage[] {
  const messages: ServerMessage[] = [];
  phone.onServerMessage = (message) => messages.push(message);
  return messages;
}

export const eventNames = (messages: ServerMessage[]): string[] =>
  messages.flatMap((m) => (m.type === "events" ? m.events.map((e) => e.name) : m.type === "event" ? [m.event.name] : []));

export async function startHarness(opts: { mock?: MockOptions; writeLockfile?: boolean; start?: boolean } = {}) {
  const dir = await mkdtemp(join(tmpdir(), "mi-agent-"));
  const lockfilePath = join(dir, "lockfile");
  const mock = new MockLcu(opts.mock);
  await mock.start();
  if (opts.writeLockfile ?? true) await mock.writeLockfile(lockfilePath);
  const store = new AgentStore();
  const events: StateEvent[] = [];
  store.subscribe((e) => events.push(...e));
  const conn = new LcuConnection({ platform: realPlatform, lockfilePath, store, logger: silentLogger, retryMs: 20 });
  if (opts.start ?? true) conn.start();
  return {
    mock,
    store,
    conn,
    events,
    lockfilePath,
    async close() {
      await conn.stop();
      mock.stop();
      await rm(dir, { recursive: true, force: true });
    },
  };
}
