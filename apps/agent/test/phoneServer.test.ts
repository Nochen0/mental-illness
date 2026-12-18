import { afterEach, describe, expect, test } from "bun:test";
import { PROTOCOL_VERSION } from "@mental-illness/protocol";
import { pairPhone, PhoneClient } from "../mock/phoneClient";
import { startAgentHarness } from "./agentHarness";
import { untilState } from "./harness";

let h: Awaited<ReturnType<typeof startAgentHarness>>;
afterEach(async () => h.close());

const closedWith = async (p: PhoneClient) => {
  await p.until(() => p.closed !== null);
  return p.closed!.code;
};

describe("pairing over HTTP", () => {
  test("a valid secret pairs once, then is dead", async () => {
    h = await startAgentHarness();
    const { secret } = h.agent.openPairing().payload;
    expect(await pairPhone(h.wsUrl, "wrong")).toBeNull();
    const creds = await pairPhone(h.wsUrl, secret);
    expect(creds?.token.length).toBeGreaterThan(20);
    expect(await pairPhone(h.wsUrl, secret)).toBeNull();
    expect(h.agent.devices.count).toBe(1);
  });
  test("no window open: refused", async () => {
    h = await startAgentHarness();
    expect(await pairPhone(h.wsUrl, "anything")).toBeNull();
  });
  test("malformed and oversized bodies are rejected", async () => {
    h = await startAgentHarness();
    const url = `http://127.0.0.1:${h.agent.phonePort}/pair`;
    expect((await fetch(url, { method: "POST", body: "{" })).status).toBe(400);
    expect((await fetch(url, { method: "POST", body: JSON.stringify({ secret: "x".repeat(10_000), deviceName: "p" }) })).status).toBe(413);
  });
  test("repeated failures from one address get rate limited", async () => {
    h = await startAgentHarness();
    h.agent.openPairing();
    let status = 0;
    for (let i = 0; i < 12; i++) {
      status = (await fetch(`http://127.0.0.1:${h.agent.phonePort}/pair`, { method: "POST", body: JSON.stringify({ secret: "no", deviceName: "p" }) })).status;
    }
    expect(status).toBe(429);
  });
});

describe("websocket auth", () => {
  test("good credentials get ok and a snapshot", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    expect(phone.authResult).toMatchObject({ ok: true, protocol: PROTOCOL_VERSION });
    expect(phone.state.lcu).toBe("connected");
  });
  test("bad token is refused and nothing is sent before auth", async () => {
    h = await startAgentHarness();
    const { creds } = await h.pairedPhone();
    const bad = new PhoneClient(h.wsUrl, { ...creds, token: "nope" });
    await bad.connect();
    expect(await closedWith(bad)).toBe(1008);
    expect(bad.authResult).toMatchObject({ ok: false, reason: "badCredentials" });
    expect(bad.messages.some((m) => m.type === "state")).toBe(false);
  });
  test("wrong protocol version", async () => {
    h = await startAgentHarness();
    const { creds } = await h.pairedPhone();
    const old = new PhoneClient(h.wsUrl, creds, 99);
    await old.connect();
    await closedWith(old);
    expect(old.authResult).toMatchObject({ ok: false, reason: "badVersion" });
  });
  test("no auth message within the timeout closes the socket", async () => {
    h = await startAgentHarness({ authTimeoutMs: 100 });
    const { creds } = await h.pairedPhone();
    const idle = new PhoneClient(h.wsUrl, creds);
    await idle.connect(false);
    await closedWith(idle);
    expect(idle.authResult).toMatchObject({ ok: false, reason: "timeout" });
  });
  test("a command before auth closes the socket", async () => {
    h = await startAgentHarness();
    const { creds } = await h.pairedPhone();
    const sneaky = new PhoneClient(h.wsUrl, creds);
    await sneaky.connect(false);
    sneaky.sendRaw({ type: "command", id: "1", command: { name: "accept" } });
    expect(await closedWith(sneaky)).toBe(1008);
  });
  test("revoking a device drops its connection and blocks reconnects", async () => {
    h = await startAgentHarness();
    const { phone, creds } = await h.pairedPhone();
    await h.agent.devices.revoke(creds.deviceId);
    expect(await closedWith(phone)).toBe(1008);
    const again = new PhoneClient(h.wsUrl, creds);
    await again.connect();
    await closedWith(again);
    expect(again.authResult).toMatchObject({ ok: false });
  });
});

describe("sync", () => {
  test("phone state follows the agent state through events", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    h.mock.enterLobby();
    h.mock.startSearch();
    await phone.until(() => phone.state.phase === "Matchmaking");
    h.mock.foundMatch();
    await phone.until(() => phone.state.readyCheck?.state === "inProgress");
    expect(phone.state).toEqual(h.agent.store.current);
  });
  test("a sequence gap triggers a resync", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    phone.seq += 5;
    h.mock.enterLobby();
    await phone.until(() => phone.resyncs > 0);
    await phone.until(() => phone.state.phase === h.agent.store.current.phase);
    expect(phone.state).toEqual(h.agent.store.current);
  });
  test("a late phone gets the current state", async () => {
    h = await startAgentHarness();
    h.mock.enterLobby();
    await untilState(h.agent.store, (s) => s.phase === "Lobby");
    const { phone } = await h.pairedPhone();
    expect(phone.state).toEqual(h.agent.store.current);
  });
});

describe("commands over the socket", () => {
  test("invalid command shape closes the connection", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    phone.sendRaw({ type: "command", id: "1", command: { name: "dropTables" } });
    expect(await closedWith(phone)).toBe(1003);
  });
  test("accept outside a ready check is refused", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    expect(await phone.command({ name: "accept" })).toMatchObject({ ok: false, error: "notReadyCheck" });
  });
  test("pick outside champ select is refused", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    expect(await phone.command({ name: "pick", actionId: 1, championId: 5 })).toMatchObject({ ok: false, error: "notInChampSelect" });
  });
  test("commands report lcuUnavailable when no client is running", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    h.mock.stop();
    await phone.until(() => phone.state.lcu === "disconnected");
    expect(await phone.command({ name: "accept" })).toMatchObject({ ok: false, error: "lcuUnavailable" });
  });
});
