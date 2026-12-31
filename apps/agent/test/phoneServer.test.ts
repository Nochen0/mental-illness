import { afterEach, describe, expect, test } from "bun:test";
import { PROTOCOL_VERSION } from "@mental-illness/protocol";
import { pairPhone, PhoneClient } from "../mock/phoneClient";
import { startAgentHarness } from "./agentHarness";
import { untilState, eventNames, record } from "./harness";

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

describe("older phones", () => {
  test("a protocol 2 phone is not sent the game event", async () => {
    h = await startAgentHarness();
    const { phone, creds } = await h.pairedPhone();
    const old = new PhoneClient(h.wsUrl, creds, 2);
    const seenByOld = record(old);
    const seen = record(phone);
    await old.connect();
    await old.until(() => old.seq >= 0);
    h.agent.store.update({ phase: "InProgress", game: "running" });
    h.agent.store.update({ phase: "WaitingForStats" });
    await old.until(() => old.state.phase === "WaitingForStats");
    await phone.until(() => phone.state.phase === "WaitingForStats");
    expect(eventNames(seen)).toContain("game");
    expect(eventNames(seenByOld)).not.toContain("game");
    expect(old.resyncs).toBe(0);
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
    const seen = record(bad);
    await bad.connect();
    expect(await closedWith(bad)).toBe(1008);
    expect(bad.authResult).toMatchObject({ ok: false, reason: "badCredentials" });
    expect(seen.some((m) => m.type === "state")).toBe(false);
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
  test("one change arrives as one message, or one per event for a phone that didn't ask", async () => {
    h = await startAgentHarness();
    const { phone, creds } = await h.pairedPhone();
    const single = new PhoneClient(h.wsUrl, creds);
    const seen = record(phone);
    const seenBySingle = record(single);
    await single.connect(false);
    single.sendRaw({ type: "auth", protocol: PROTOCOL_VERSION, ...creds });
    await single.until(() => single.seq >= 0);
    seen.length = 0;
    seenBySingle.length = 0;
    h.agent.store.update({ phase: "Matchmaking", queueId: 420 });
    await phone.until(() => phone.state.queueId === 420);
    await single.until(() => single.state.queueId === 420);
    expect(seen.map((m) => m.type)).toEqual(["events"]);
    expect(seenBySingle.map((m) => m.type)).toEqual(["event", "event"]);
    expect(eventNames(seen)).toEqual(eventNames(seenBySingle));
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
  test("start and cancel the queue outside a lobby are refused", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    expect(await phone.command({ name: "startQueue" })).toMatchObject({ ok: false, error: "notInLobby" });
    expect(await phone.command({ name: "cancelQueue" })).toMatchObject({ ok: false, error: "notInQueue" });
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

describe("the lobby", () => {
  test("the phone sees the lobby come, change and go", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    h.mock.enterLobby({ queueId: 440, maxLobbySize: 5 }, 2);
    await phone.until(() => phone.state.lobby !== null);
    expect(phone.state.lobby).toMatchObject({ queueId: 440, draft: true, isLeader: true, canStart: true, maxMembers: 5, positions: ["middle", "bottom"] });
    expect(phone.state.lobby?.members).toHaveLength(2);
    h.mock.updateLobby((l) => (l.members[1].ready = false));
    await phone.until(() => phone.state.lobby?.members[1]?.ready === false);
    expect(phone.state).toEqual(h.agent.store.current);
    h.mock.leaveLobby();
    await phone.until(() => phone.state.lobby === null);
  });
  test("a phone that connects late gets the lobby", async () => {
    h = await startAgentHarness();
    h.mock.enterLobby({ queueId: 450, gameMode: "ARAM", showPositionSelector: false });
    await untilState(h.agent.store, (s) => s.lobby !== null);
    const { phone } = await h.pairedPhone();
    expect(phone.state.lobby).toMatchObject({ queueId: 450, gameMode: "ARAM", draft: false, positions: null });
  });
  test("startQueue starts the search, cancelQueue ends it", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    h.mock.enterLobby();
    await phone.until(() => phone.state.phase === "Lobby" && phone.state.lobby !== null);
    expect(await phone.command({ name: "startQueue" })).toMatchObject({ ok: true });
    await phone.until(() => phone.state.phase === "Matchmaking");
    expect(phone.state.lobby?.canStart).toBe(false);
    expect(h.mock.writes.map((w) => `${w.method} ${w.path}`)).toContain("POST /lol-lobby/v2/lobby/matchmaking/search");
    // a second press while queueing is refused before it reaches the client
    expect(await phone.command({ name: "startQueue" })).toMatchObject({ ok: false, error: "notInLobby" });

    expect(await phone.command({ name: "cancelQueue" })).toMatchObject({ ok: true });
    await phone.until(() => phone.state.phase === "Lobby");
    expect(h.mock.writes.map((w) => `${w.method} ${w.path}`)).toContain("DELETE /lol-lobby/v2/lobby/matchmaking/search");
    expect(phone.state.lobby?.canStart).toBe(true);
  });
  test("startQueue is refused when the client says the lobby cannot start", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    h.mock.enterLobby({}, 2);
    h.mock.updateLobby((l) => (l.canStartActivity = false));
    await phone.until(() => phone.state.lobby?.canStart === false);
    expect(await phone.command({ name: "startQueue" })).toMatchObject({ ok: false, error: "cannotStartQueue" });
    expect(h.mock.writes.filter((w) => w.method === "POST")).toHaveLength(0);
  });
  test("startQueue is refused while the rank gap is too large", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    h.mock.enterLobby({}, 2);
    h.mock.updateLobby((l) => {
      l.gameConfig.queueId = 420;
      l.restrictions = [{ restrictionCode: "TeamDivisionRestriction" }];
    });
    await phone.until(() => phone.state.lobby?.rankGapTooLarge === true);
    expect(await phone.command({ name: "startQueue" })).toMatchObject({ ok: false, error: "cannotStartQueue" });
    expect(h.mock.writes.filter((w) => w.method === "POST")).toHaveLength(0);
  });
  test("startQueue is refused for a member who is not the leader", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    h.mock.enterLobby({}, 2);
    h.mock.updateLobby((l) => {
      l.localMember.isLeader = false;
    });
    await phone.until(() => phone.state.lobby?.isLeader === false);
    expect(await phone.command({ name: "startQueue" })).toMatchObject({ ok: false, error: "cannotStartQueue" });
  });
  test("startQueue starts a custom lobby through the custom start call", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    h.mock.enterLobby({ queueId: 3110, isCustom: true, maxLobbySize: 10 });
    await phone.until(() => phone.state.lobby?.isCustom === true);
    expect(await phone.command({ name: "startQueue" })).toMatchObject({ ok: true });
    expect(h.mock.writes.filter((w) => w.method === "POST").map((w) => w.path)).toEqual(["/lol-lobby/v1/lobby/custom/start-champ-select"]);
    // the mock is in Matchmaking now; the phone stays in the lobby until champ select
    await Bun.sleep(100);
    expect(phone.state.phase).toBe("Lobby");
  });
  test("a custom lobby takes one role per player", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    h.mock.enterLobby({ queueId: 3110, isCustom: true, maxLobbySize: 10 });
    // the mock carries a second preference over, as a real lobby did
    await phone.until(() => phone.state.lobby?.isCustom === true);
    expect(phone.state.lobby?.positions?.[1]).toBeNull();
    expect(await phone.command({ name: "setPositions", first: "top", second: "jungle" })).toMatchObject({ ok: false, error: "invalid" });
    expect(await phone.command({ name: "setPositions", first: "top", second: null })).toMatchObject({ ok: true });
    expect(h.mock.writes.at(-1)).toMatchObject({ method: "PUT", body: { firstPreference: "TOP", secondPreference: "UNSELECTED" } });
  });
  test("setPositions changes my lane preferences and the phone sees them", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    h.mock.enterLobby();
    await phone.until(() => phone.state.lobby?.positions?.[0] === "middle");
    expect(await phone.command({ name: "setPositions", first: "fill", second: null })).toMatchObject({ ok: true });
    await phone.until(() => phone.state.lobby?.positions?.[0] === "fill");
    expect(phone.state.lobby?.positions).toEqual(["fill", null]);
    expect(h.mock.writes.at(-1)).toMatchObject({ method: "PUT", body: { firstPreference: "FILL", secondPreference: "UNSELECTED" } });
    expect(await phone.command({ name: "setPositions", first: "top", second: null })).toMatchObject({ ok: true });
    await phone.until(() => phone.state.lobby?.positions?.[1] === null);
  });
  test("setPositions refuses the same lane twice, a second role with or as fill, modes without roles, and no lobby", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    expect(await phone.command({ name: "setPositions", first: "top", second: "jungle" })).toMatchObject({ ok: false, error: "notInLobby" });
    h.mock.enterLobby();
    await phone.until(() => phone.state.lobby !== null);
    expect(await phone.command({ name: "setPositions", first: "top", second: "top" })).toMatchObject({ ok: false, error: "invalid" });
    expect(await phone.command({ name: "setPositions", first: "fill", second: "top" })).toMatchObject({ ok: false, error: "invalid" });
    expect(await phone.command({ name: "setPositions", first: "top", second: "fill" })).toMatchObject({ ok: false, error: "invalid" });
    expect(await phone.command({ name: "setPositions", first: "fill", second: "fill" })).toMatchObject({ ok: false, error: "invalid" });
    h.mock.enterLobby({ queueId: 450, gameMode: "ARAM", showPositionSelector: false });
    await phone.until(() => phone.state.lobby?.positions === null);
    expect(await phone.command({ name: "setPositions", first: "top", second: "jungle" })).toMatchObject({ ok: false, error: "unsupportedMode" });
    expect(h.mock.writes.filter((w) => w.method === "PUT")).toHaveLength(0);
  });
  test("a member who is not the leader can cancel the queue", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    h.mock.enterLobby({}, 2);
    h.mock.updateLobby((l) => {
      l.localMember.isLeader = false;
    });
    h.mock.startSearch();
    await phone.until(() => phone.state.phase === "Matchmaking" && phone.state.lobby?.isLeader === false);
    expect(await phone.command({ name: "cancelQueue" })).toMatchObject({ ok: true });
    await phone.until(() => phone.state.phase === "Lobby");
  });
  for (const [who, config, leader] of [
    ["the leader", {}, true],
    ["a member", {}, false],
    ["a custom lobby's host", { queueId: 3110, isCustom: true, maxLobbySize: 10 }, true],
  ] as const) {
    test(`leaveLobby takes ${who} out of the lobby`, async () => {
      h = await startAgentHarness();
      const { phone } = await h.pairedPhone();
      h.mock.enterLobby(config, 2);
      h.mock.updateLobby((l) => {
        l.localMember.isLeader = leader;
      });
      await phone.until(() => phone.state.phase === "Lobby" && phone.state.lobby?.isLeader === leader);
      expect(await phone.command({ name: "leaveLobby" })).toMatchObject({ ok: true });
      await phone.until(() => phone.state.phase === "None" && phone.state.lobby === null);
      expect(h.mock.writes.map((w) => `${w.method} ${w.path}`)).toEqual(["DELETE /lol-lobby/v2/lobby"]);
    });
  }
  test("leaveLobby is refused with no lobby and while in queue", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    expect(await phone.command({ name: "leaveLobby" })).toMatchObject({ ok: false, error: "notInLobby" });
    h.mock.enterLobby();
    h.mock.startSearch();
    await phone.until(() => phone.state.phase === "Matchmaking");
    expect(await phone.command({ name: "leaveLobby" })).toMatchObject({ ok: false, error: "notInLobby" });
    expect(h.mock.writes).toHaveLength(0);
  });
  test("leaveLobby is refused while a custom game is starting, though the phone still shows the lobby", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    h.mock.enterLobby({ queueId: 3110, isCustom: true, maxLobbySize: 10 });
    await phone.until(() => phone.state.lobby?.isCustom === true);
    expect(await phone.command({ name: "startQueue" })).toMatchObject({ ok: true });
    expect(phone.state.phase).toBe("Lobby");
    expect(await phone.command({ name: "leaveLobby" })).toMatchObject({ ok: false, error: "notInLobby" });
    expect(h.mock.writes.filter((w) => w.method === "DELETE")).toHaveLength(0);
  });
  test("createLobby opens a lobby for a mode, and the leader can change the mode", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    expect(await phone.command({ name: "createLobby", queueId: 420 })).toMatchObject({ ok: true });
    await phone.until(() => phone.state.phase === "Lobby" && phone.state.lobby?.queueId === 420);
    expect(h.mock.writes.at(-1)).toMatchObject({ method: "POST", path: "/lol-lobby/v2/lobby", body: { queueId: 420 } });
    expect(await phone.command({ name: "createLobby", queueId: 450 })).toMatchObject({ ok: true });
    await phone.until(() => phone.state.lobby?.queueId === 450);
    expect(phone.state.lobby).toMatchObject({ gameMode: "ARAM", draft: false, positions: null });
  });
  test("createLobby works from the post-game screens", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    h.agent.store.update({ phase: "EndOfGame" });
    await phone.until(() => phone.state.phase === "EndOfGame");
    expect(await phone.command({ name: "createLobby", queueId: 420 })).toMatchObject({ ok: true });
    await phone.until(() => phone.state.phase === "Lobby");
  });
  test("createLobby refuses modes off the list, non-leaders, and a queue in progress", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    expect(await phone.command({ name: "createLobby", queueId: 3110 })).toMatchObject({ ok: false, error: "unsupportedMode" });
    // the real client answered INVALID_LOBBY to 430, and Swiftplay needs more setup than the phone offers
    for (const queueId of [430, 480]) expect(await phone.command({ name: "createLobby", queueId })).toMatchObject({ ok: false, error: "unsupportedMode" });
    h.mock.enterLobby({}, 2);
    h.mock.updateLobby((l) => {
      l.localMember.isLeader = false;
    });
    await phone.until(() => phone.state.lobby?.isLeader === false);
    expect(await phone.command({ name: "createLobby", queueId: 440 })).toMatchObject({ ok: false, error: "cannotCreateLobby" });
    h.mock.updateLobby((l) => {
      l.localMember.isLeader = true;
    });
    h.mock.startSearch();
    await phone.until(() => phone.state.phase === "Matchmaking");
    expect(await phone.command({ name: "createLobby", queueId: 440 })).toMatchObject({ ok: false, error: "cannotCreateLobby" });
    expect(h.mock.writes.filter((w) => w.method === "POST" && w.path === "/lol-lobby/v2/lobby")).toHaveLength(0);
  });
  test("listQueues offers the curated modes the client has enabled", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    const reply = await phone.command({ name: "listQueues" });
    expect(reply).toMatchObject({ ok: true, data: { kind: "queues" } });
    const ids = reply.data?.kind === "queues" ? reply.data.queueIds : [];
    expect(ids).toEqual([420, 440, 400, 450, 2400, 1750]);
    h.mock.disabledQueues.add(2400);
    h.mock.disabledQueues.add(450);
    const fewer = await phone.command({ name: "listQueues" });
    expect(fewer.data).toEqual({ kind: "queues", queueIds: [420, 440, 400, 1750] });
  });
  test("listQueues falls back to every curated mode when the client does not answer", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    h.mock.queuesReady = false;
    const reply = await phone.command({ name: "listQueues" });
    expect(reply.data).toEqual({ kind: "queues", queueIds: [420, 440, 400, 450, 2400, 1750] });
  });
});
