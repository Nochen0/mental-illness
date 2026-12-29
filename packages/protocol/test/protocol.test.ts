import { describe, expect, test } from "bun:test";
import {
  AgentState,
  PROTOCOL_VERSION,
  PairResponse,
  ServerMessage,
  encodeServerMessage,
  parseClientMessage,
} from "../src";

const cmd = (command: unknown) => parseClientMessage(JSON.stringify({ type: "command", id: "c1", command }));

describe("client messages", () => {
  test("accepts auth", () => {
    const r = parseClientMessage(JSON.stringify({ type: "auth", protocol: 1, deviceId: "d", token: "t" }));
    expect(r.ok).toBe(true);
  });

  test("rejects auth without a token", () => {
    expect(parseClientMessage(JSON.stringify({ type: "auth", protocol: 1, deviceId: "d" })).ok).toBe(false);
  });

  test("rejects non-json and unknown message types", () => {
    expect(parseClientMessage("nope").ok).toBe(false);
    expect(parseClientMessage(JSON.stringify({ type: "pair", secret: "x" })).ok).toBe(false);
  });

  test("accepts each command", () => {
    const ok = [
      { name: "accept" },
      { name: "hover", actionId: 3, championId: 266 },
      { name: "pick", actionId: 14, championId: 236 },
      { name: "ban", actionId: 2, championId: 119 },
      // -1 is the client's "no ban"
      { name: "ban", actionId: 2, championId: -1 },
      { name: "hover", actionId: 2, championId: -1 },
      { name: "setSpells", spell1Id: 4, spell2Id: 14 },
      { name: "listChampions", kind: "owned" },
      { name: "listRunePages" },
      { name: "selectRunePage", pageId: 12 },
      {
        name: "saveRunePage",
        page: { name: "mid", primaryStyleId: 8000, subStyleId: 8300, selectedPerkIds: [1, 2, 3, 4, 5, 6, 7, 8, 9] },
      },
    ];
    for (const c of ok) expect(cmd(c).ok).toBe(true);
  });

  test("rejects malformed commands", () => {
    expect(cmd({ name: "hover", actionId: 3 }).ok).toBe(false);
    expect(cmd({ name: "hover", actionId: 3, championId: 0 }).ok).toBe(false);
    expect(cmd({ name: "ban", actionId: 3, championId: -2 }).ok).toBe(false);
    expect(cmd({ name: "pick", actionId: 3, championId: -1 }).ok).toBe(false);
    expect(cmd({ name: "hover", actionId: -1, championId: 1 }).ok).toBe(false);
    expect(cmd({ name: "lock", actionId: 1 }).ok).toBe(false);
    expect(cmd({ name: "listChampions", kind: "everything" }).ok).toBe(false);
    expect(
      cmd({
        name: "saveRunePage",
        page: { name: "x", primaryStyleId: 1, subStyleId: 2, selectedPerkIds: [1, 2, 3] },
      }).ok,
    ).toBe(false);
  });

  test("rejects a command without an id", () => {
    expect(parseClientMessage(JSON.stringify({ type: "command", command: { name: "accept" } })).ok).toBe(false);
  });
});

describe("server messages", () => {
  const idle: AgentState = {
    lcu: "disconnected",
    phase: "None",
    game: null,
    queueId: null,
    readyCheck: null,
    champSelect: null,
    lobby: null,
    invites: [],
    queueSeconds: null,
    autoAcceptAt: null,
  };

  test("a state from an agent that predates invites parses with none", () => {
    const { invites: _invites, ...old } = idle;
    const parsed = ServerMessage.parse({ type: "state", seq: 1, state: old });
    expect(parsed.type === "state" && parsed.state.invites).toEqual([]);
  });
  test("a state from an agent that predates the lobby parses with no lobby", () => {
    const { lobby: _lobby, ...old } = idle;
    const parsed = ServerMessage.parse({ type: "state", seq: 0, state: old });
    expect(parsed.type === "state" && parsed.state.lobby).toBeNull();
  });

  test("round-trips a state message", () => {
    const text = encodeServerMessage({ type: "state", seq: 0, state: idle });
    expect(ServerMessage.parse(JSON.parse(text))).toEqual({ type: "state", seq: 0, state: idle });
  });

  test("event messages need a positive seq and a known event", () => {
    const ok = { type: "event", seq: 1, event: { name: "phase", phase: "Lobby" } };
    expect(ServerMessage.safeParse(ok).success).toBe(true);
    expect(ServerMessage.safeParse({ ...ok, seq: 0 }).success).toBe(false);
    expect(ServerMessage.safeParse({ ...ok, event: { name: "nope" } }).success).toBe(false);
  });

  test("resync is a valid client message", () => {
    expect(parseClientMessage(JSON.stringify({ type: "resync" })).ok).toBe(true);
  });

  test("accepts an unsupported champ select", () => {
    const r = AgentState.safeParse({ ...idle, phase: "ChampSelect", champSelect: { supported: false, queueId: 450 } });
    expect(r.success).toBe(true);
  });

  test("rejects an unknown phase", () => {
    expect(AgentState.safeParse({ ...idle, phase: "Spectating" }).success).toBe(false);
  });

  test("command result carries a typed error", () => {
    const ok = ServerMessage.safeParse({ type: "commandResult", id: "c1", ok: false, error: "notYourTurn" });
    expect(ok.success).toBe(true);
    const bad = ServerMessage.safeParse({ type: "commandResult", id: "c1", ok: false, error: "oops" });
    expect(bad.success).toBe(false);
  });

  test("pair response pins the protocol version", () => {
    expect(PairResponse.safeParse({ protocol: PROTOCOL_VERSION, deviceId: "d", token: "t" }).success).toBe(true);
    expect(PairResponse.safeParse({ protocol: 99, deviceId: "d", token: "t" }).success).toBe(false);
  });
});

test("a skin list from an agent without chroma names still parses", () => {
  const skin = { id: 84004, name: "Nurse Akali", unlocked: true, chromaIds: [84033] };
  const parsed = ServerMessage.parse({ type: "commandResult", id: "9", ok: true, data: { kind: "skins", championId: 84, skins: [skin] } });
  expect(parsed).toMatchObject({ data: { skins: [{ id: 84004, chromas: [] }] } });
});
