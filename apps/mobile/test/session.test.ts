import { hostname } from "node:os";
import { afterEach, describe, expect, test } from "bun:test";
import type { SocketLike } from "@mental-illness/protocol";
import { Session, type CredentialStore, type SessionSnapshot, type PairingBook } from "../src/connection/session";
import { startAgentHarness } from "../../agent/test/agentHarness";

let h: Awaited<ReturnType<typeof startAgentHarness>>;
const sessions: Session[] = [];
afterEach(async () => {
  for (const s of sessions.splice(0)) s.stop();
  await h.close();
});

function memoryStore(initial: PairingBook = { active: null, items: [] }): CredentialStore & { value: PairingBook } {
  const store = {
    value: initial,
    load: async () => store.value,
    save: async (b: PairingBook) => void (store.value = b),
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
  async function connectedOverFakeableSocket(timing?: { idleMs: number; replyMs: number; commandMs: number }, rewrite?: (data: string) => string) {
    h = await startAgentHarness();
    // mute drops everything from the agent without closing, like a dead Wi-Fi link
    const link = { mute: false, sockets: 0, sent: [] as string[], rewrite: (data: string) => data, deliver: (_data: string) => {} };
    const session = new Session({
      store: memoryStore(),
      deviceName: "test phone",
      backoffMs: [10_000],
      timing,
      socketFactory: (url) => {
        const ws = new WebSocket(url);
        link.sockets += 1;
        const socket: SocketLike = { onopen: null, onmessage: null, onclose: null, onerror: null, send: (d) => void (link.sent.push(d), ws.send(d)), close: () => ws.close() };
        ws.onopen = (e) => socket.onopen?.(e);
        ws.onclose = (e) => socket.onclose?.(e);
        ws.onerror = (e) => socket.onerror?.(e);
        ws.onmessage = (e) => void (link.mute || socket.onmessage?.({ data: link.rewrite(String(e.data)) }));
        link.deliver = (data) => socket.onmessage?.({ data });
        return socket;
      },
    });
    if (rewrite) link.rewrite = rewrite;
    sessions.push(session);
    await session.start();
    await session.pairWith(h.wsUrl, h.agent.openPairing().payload.secret);
    await until(session, (s) => s.status.kind === "connected");
    return { session, link };
  }

  const quick = { idleMs: 40, replyMs: 40, commandMs: 5000 };

  test("pings keep a quiet connection open", async () => {
    const { session, link } = await connectedOverFakeableSocket(quick);
    await Bun.sleep(300);
    expect(session.getSnapshot().status.kind).toBe("connected");
    expect(link.sockets).toBe(1);
  });

  test("a connection that goes silent is dropped", async () => {
    const { session, link } = await connectedOverFakeableSocket(quick);
    link.mute = true;
    await until(session, (s) => s.status.kind === "offline");
  });

  test("a command with no reply gives up", async () => {
    const { session, link } = await connectedOverFakeableSocket({ idleMs: 10_000, replyMs: 10_000, commandMs: 50 });
    link.mute = true;
    expect(await session.command({ name: "listQueues" })).toMatchObject({ ok: false, error: "notConnected" });
  });

  test("an agent without push is never sent setPush", async () => {
    const { session, link } = await connectedOverFakeableSocket(undefined, (data) => data.replace(',"push":true', ""));
    expect(await session.command({ name: "setPush", token: null, matchFound: false, gameStarted: false })).toMatchObject({ ok: false });
    expect(link.sent.some((d) => d.includes("setPush"))).toBe(false);
    expect(session.getSnapshot().status.kind).toBe("connected");
  });

  test("an unreadable message asks for a phone app update", async () => {
    const { session, link } = await connectedOverFakeableSocket();
    link.deliver(JSON.stringify({ type: "event", seq: 1, event: { name: "phase", phase: "FromTheFuture" } }));
    expect(session.getSnapshot().status).toEqual({ kind: "rejected", reason: "badVersion", outdated: "app" });
  });

  test("retries stay offline, including a foreground nudge", async () => {
    h = await startAgentHarness();
    let attempts = 0;
    const creds = { deviceId: "d", token: "t", url: h.wsUrl };
    const session = new Session({
      store: memoryStore({ active: "d", items: [creds] }),
      deviceName: "test phone",
      backoffMs: [10],
      socketFactory: () => {
        attempts += 1;
        const socket: SocketLike = { onopen: null, onmessage: null, onclose: null, onerror: null, send: () => {}, close: () => {} };
        setTimeout(() => socket.onerror?.({}), 1);
        return socket;
      },
    });
    sessions.push(session);
    const seen: string[] = [];
    session.subscribe(() => {
      const { kind } = session.getSnapshot().status;
      if (seen.at(-1) !== kind) seen.push(kind);
    });
    await session.start();
    await until(session, () => attempts >= 3);
    session.nudge();
    expect(seen).toEqual(["starting", "connecting", "offline"]);
  });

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
    expect(store.value.items[0]?.url).toBe(h.wsUrl);
    expect(snap.pcs[0]?.name).toBe(hostname());
    expect(store.value.active).toBe(store.value.items[0]?.deviceId ?? null);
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

  test("removing the only PC clears the credentials and shows pairing", async () => {
    h = await startAgentHarness();
    const store = memoryStore();
    const session = newSession(store);
    await session.start();
    await session.pairWith(h.wsUrl, h.agent.openPairing().payload.secret);
    await until(session, (s) => s.status.kind === "connected");
    await session.remove(session.getSnapshot().activeId!);
    expect(store.value).toEqual({ active: null, items: [] });
    expect(session.getSnapshot().status.kind).toBe("unpaired");
    expect(session.getSnapshot().pcs).toEqual([]);
  });

  describe("with two PCs", () => {
    let h2: Awaited<ReturnType<typeof startAgentHarness>>;
    afterEach(async () => {
      await h2.close();
    });

    const pairBoth = async (store = memoryStore()) => {
      h = await startAgentHarness();
      h2 = await startAgentHarness();
      const session = newSession(store);
      await session.start();
      await session.pairWith(h.wsUrl, h.agent.openPairing().payload.secret);
      await until(session, (s) => s.status.kind === "connected");
      session.startAdding();
      expect(session.getSnapshot().status.kind).toBe("unpaired");
      await session.pairWith(h2.wsUrl, h2.agent.openPairing().payload.secret);
      await until(session, (s) => s.status.kind === "connected" && s.url === h2.wsUrl);
      return session;
    };

    test("adding another PC keeps the first and switches to the new one", async () => {
      const store = memoryStore();
      const session = await pairBoth(store);
      expect(session.getSnapshot().pcs.map((p) => p.url)).toEqual([h.wsUrl, h2.wsUrl]);
      expect(store.value.items).toHaveLength(2);
    });

    test("switching goes back to the first PC", async () => {
      const session = await pairBoth();
      const first = session.getSnapshot().pcs[0]!.id;
      await session.switchTo(first);
      expect(session.getSnapshot().activeId).toBe(first);
      await until(session, (s) => s.status.kind === "connected" && s.url === h.wsUrl);
    });

    test("cancelling the add returns to the active PC", async () => {
      const session = await pairBoth();
      session.startAdding();
      expect(session.getSnapshot().status.kind).toBe("unpaired");
      session.cancelAdding();
      await until(session, (s) => s.status.kind === "connected");
    });

    test("removing the active PC moves to the other one", async () => {
      const store = memoryStore();
      const session = await pairBoth(store);
      await session.remove(session.getSnapshot().activeId!);
      expect(session.getSnapshot().pcs).toHaveLength(1);
      await until(session, (s) => s.status.kind === "connected" && s.url === h.wsUrl);
    });

    test("removing the active PC without reconnecting lands on pairing", async () => {
      const session = await pairBoth();
      await session.remove(session.getSnapshot().activeId!, { reconnect: false });
      expect(session.getSnapshot().status.kind).toBe("unpaired");
      expect(session.getSnapshot().activeId).toBeNull();
      expect(session.getSnapshot().pcs).toHaveLength(1);
    });

    test("pairing the same PC again replaces its entry", async () => {
      const session = await pairBoth();
      await session.pairWith(h2.wsUrl, h2.agent.openPairing().payload.secret);
      expect(session.getSnapshot().pcs).toHaveLength(2);
    });

    test("a restart reconnects to the PC that was active", async () => {
      const store = memoryStore();
      const first = await pairBoth(store);
      first.stop();
      const second = newSession(store);
      await second.start();
      await until(second, (s) => s.status.kind === "connected" && s.url === h2.wsUrl);
    });
  });

  test("PC prefs come with the state and a write round-trips", async () => {
    h = await startAgentHarness();
    const session = newSession(memoryStore());
    await session.start();
    const { secret } = h.agent.openPairing().payload;
    await session.pairWith(h.wsUrl, secret);
    const snap = await until(session, (s) => s.status.kind === "connected" && s.state.prefs !== undefined);
    const prefs = snap.state.prefs!;
    const values = { autoAccept: { ...prefs.values.autoAccept, mode: "instant" as const } };
    expect((await session.command({ name: "setPrefs", baseRev: prefs.rev, values })).ok).toBe(true);
    await until(session, (s) => s.state.prefs?.values.autoAccept.mode === "instant");
    const stale = await session.command({ name: "setPrefs", baseRev: prefs.rev, values });
    expect(stale).toMatchObject({ ok: false, error: "staleRev", data: { kind: "prefs" } });
  });
});
