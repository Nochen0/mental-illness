import { afterEach, describe, expect, test } from "bun:test";
import { Session, type CredentialStore, type SessionSnapshot, type StoredPairing } from "../src/connection/session";
import { startAgentHarness } from "../../agent/test/agentHarness";

let h: Awaited<ReturnType<typeof startAgentHarness>>;
const sessions: Session[] = [];
afterEach(async () => {
  for (const s of sessions.splice(0)) s.stop();
  await h.close();
});

function memoryStore(initial: StoredPairing | null = null): CredentialStore & { value: StoredPairing | null } {
  const store = {
    value: initial,
    load: async () => store.value,
    save: async (p: StoredPairing) => void (store.value = p),
    clear: async () => void (store.value = null),
  };
  return store;
}

const newSession = (store: CredentialStore) => {
  const s = new Session({ store, deviceName: "test phone", backoffMs: [10, 20] });
  sessions.push(s);
  return s;
};

function until(session: Session, predicate: (s: SessionSnapshot) => boolean, timeoutMs = 5000): Promise<SessionSnapshot> {
  return new Promise((resolve, reject) => {
    const check = () => {
      if (!predicate(session.getSnapshot())) return;
      off();
      clearTimeout(timer);
      resolve(session.getSnapshot());
    };
    const off = session.subscribe(check);
    const timer = setTimeout(() => {
      off();
      reject(new Error(`condition not reached; status ${JSON.stringify(session.getSnapshot().status)}`));
    }, timeoutMs);
    check();
  });
}

describe("Session against the real agent", () => {
  test("starts unpaired, pairs, connects and mirrors the agent state", async () => {
    h = await startAgentHarness();
    const store = memoryStore();
    const session = newSession(store);
    await session.start();
    expect(session.getSnapshot().status.kind).toBe("unpaired");

    const { secret } = h.agent.openPairing().payload;
    expect(await session.pairWith(h.wsUrl, secret)).toBe(true);
    const snap = await until(session, (s) => s.status.kind === "connected");
    expect(snap.state.lcu).toBe("connected");
    expect(store.value?.url).toBe(h.wsUrl);
  });

  test("a restart with stored credentials connects without pairing", async () => {
    h = await startAgentHarness();
    const store = memoryStore();
    const first = newSession(store);
    await first.start();
    await first.pairWith(h.wsUrl, h.agent.openPairing().payload.secret);
    await until(first, (s) => s.status.kind === "connected");
    first.stop();

    const second = newSession(store);
    await second.start();
    await until(second, (s) => s.status.kind === "connected");
  });

  test("a wrong secret leaves the phone unpaired with a reason", async () => {
    h = await startAgentHarness();
    const session = newSession(memoryStore());
    await session.start();
    h.agent.openPairing();
    expect(await session.pairWith(h.wsUrl, "wrong")).toBe(false);
    expect(session.getSnapshot().status).toEqual({ kind: "unpaired", pairError: "rejected" });
  });

  test("an unreachable agent at pairing time is reported as unreachable", async () => {
    h = await startAgentHarness();
    const session = newSession(memoryStore());
    await session.start();
    expect(await session.pairWith("ws://127.0.0.1:1", "x")).toBe(false);
    expect(session.getSnapshot().status).toEqual({ kind: "unpaired", pairError: "unreachable" });
  });

  test("a revoked device ends up rejected, not retrying forever", async () => {
    h = await startAgentHarness();
    const session = newSession(memoryStore());
    await session.start();
    await session.pairWith(h.wsUrl, h.agent.openPairing().payload.secret);
    await until(session, (s) => s.status.kind === "connected");
    const list = (await (await h.control("/devices")).json()) as { devices: Array<{ deviceId: string }> };
    await h.control(`/devices/${list.devices[0]!.deviceId}`, { method: "DELETE" });
    const snap = await until(session, (s) => s.status.kind === "rejected");
    expect(snap.status).toEqual({ kind: "rejected", reason: "badCredentials" });
  });

  test("commands go through, and fail cleanly when not connected", async () => {
    h = await startAgentHarness();
    const session = newSession(memoryStore());
    await session.start();
    expect(await session.command({ name: "accept" })).toEqual({ ok: false, error: "notConnected" });
    await session.pairWith(h.wsUrl, h.agent.openPairing().payload.secret);
    await until(session, (s) => s.status.kind === "connected");
    const out = await session.command({ name: "accept" });
    expect(out).toEqual({ ok: false, error: "notReadyCheck" });
  });

  test("unpair clears the credentials", async () => {
    h = await startAgentHarness();
    const store = memoryStore();
    const session = newSession(store);
    await session.start();
    await session.pairWith(h.wsUrl, h.agent.openPairing().payload.secret);
    await until(session, (s) => s.status.kind === "connected");
    await session.unpair();
    expect(store.value).toBeNull();
    expect(session.getSnapshot().status.kind).toBe("unpaired");
  });
});
