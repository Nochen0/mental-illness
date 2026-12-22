import { describe, expect, test } from "bun:test";
import { translateLobby, translateQueueAvailability, translatePhase, translateReadyCheck } from "../src/lcu/translate";

describe("translatePhase", () => {
  test("accepts known phases", () => {
    for (const p of ["None", "Lobby", "Matchmaking", "ReadyCheck", "ChampSelect", "InProgress", "TerminatedInError"]) {
      expect(translatePhase(p)).toBe(p as never);
    }
  });

  test("skips unknown phases and non-strings", () => {
    expect(translatePhase("Spectating")).toBeNull();
    expect(translatePhase(5)).toBeNull();
    expect(translatePhase(null)).toBeNull();
  });
});

describe("translateReadyCheck", () => {
  const raw = (over: Record<string, unknown>) => ({ state: "InProgress", playerResponse: "None", timer: 3, ...over });

  test("can accept while in progress and not yet answered", () => {
    expect(translateReadyCheck(raw({}))).toEqual({
      state: "inProgress",
      playerResponse: "none",
      secondsElapsed: 3,
      canAccept: true,
    });
  });

  test("cannot accept again after accepting", () => {
    expect(translateReadyCheck(raw({ playerResponse: "Accepted" }))?.canAccept).toBe(false);
  });

  test("everyone ready", () => {
    expect(translateReadyCheck(raw({ state: "EveryoneReady", playerResponse: "Accepted" }))).toMatchObject({
      state: "everyoneReady",
      canAccept: false,
    });
  });

  test("unknown states and responses never allow accepting", () => {
    expect(translateReadyCheck(raw({ state: "StrangerNotReady" }))).toMatchObject({ state: "unknown", canAccept: false });
    expect(translateReadyCheck(raw({ playerResponse: "Maybe" }))).toMatchObject({ playerResponse: "unknown", canAccept: false });
  });

  test("the not-attached error body is null", () => {
    expect(translateReadyCheck({ errorCode: "RPC_ERROR", httpStatus: 404, message: "Not attached to a matchmaking queue." })).toBeNull();
  });
});

// shaped like lobbies recorded from a real client
describe("translateLobby", () => {
  const member = (over: Record<string, unknown> = {}) => ({
    puuid: "h:6ac1cf23",
    summonerName: "",
    isLeader: true,
    isSpectator: false,
    ready: true,
    firstPositionPreference: "MIDDLE",
    secondPositionPreference: "BOTTOM",
    ...over,
  });
  const raw = (config: Record<string, unknown> = {}, over: Record<string, unknown> = {}) => ({
    canStartActivity: true,
    gameConfig: { queueId: 420, gameMode: "CLASSIC", mapId: 11, isCustom: false, maxLobbySize: 2, showPositionSelector: true, ...config },
    localMember: member(),
    members: [member()],
    ...over,
  });

  test("a ranked solo/duo lobby", () => {
    expect(translateLobby(raw())).toEqual({
      queueId: 420,
      gameMode: "CLASSIC",
      mapId: 11,
      isCustom: false,
      draft: true,
      members: [{ name: null, isLeader: true, ready: true, isLocal: true, positions: ["middle", "bottom"] }],
      maxMembers: 2,
      isLeader: true,
      canStart: true,
      positions: ["middle", "bottom"],
    });
  });

  test("modes without a position selector carry no positions, and are not draft", () => {
    const aram = translateLobby(raw({ queueId: 450, gameMode: "ARAM", mapId: 12, maxLobbySize: 5, showPositionSelector: false }));
    expect(aram).toMatchObject({ queueId: 450, draft: false, positions: null, members: [{ positions: null }] });
  });

  test("unset preferences are null, not a position", () => {
    const lobby = translateLobby(raw({}, { localMember: member({ firstPositionPreference: "UNSELECTED", secondPositionPreference: "" }) }));
    expect(lobby?.positions).toEqual([null, null]);
  });

  test("a custom draft lobby is custom and draft", () => {
    expect(translateLobby(raw({ queueId: 3110, isCustom: true, maxLobbySize: 10 }))).toMatchObject({ isCustom: true, draft: true });
  });

  test("a party: only the local member is local, spectators do not count, names are kept", () => {
    const friend = member({ puuid: "h:other", summonerName: "Friend", isLeader: false, ready: false, firstPositionPreference: "FILL", secondPositionPreference: "UNSELECTED" });
    const watcher = member({ puuid: "h:watch", isSpectator: true });
    const lobby = translateLobby(raw({}, { members: [member(), friend, watcher], canStartActivity: false }));
    expect(lobby?.members).toEqual([
      { name: null, isLeader: true, ready: true, isLocal: true, positions: ["middle", "bottom"] },
      { name: "Friend", isLeader: false, ready: false, isLocal: false, positions: ["fill", null] },
    ]);
    expect(lobby?.canStart).toBe(false);
  });

  test("a member that is not the leader", () => {
    expect(translateLobby(raw({}, { localMember: member({ isLeader: false }) }))?.isLeader).toBe(false);
  });

  test("a queue id of -1 or none is no queue", () => {
    expect(translateLobby(raw({ queueId: -1 }))?.queueId).toBeNull();
    expect(translateLobby(raw({ queueId: null }))).toMatchObject({ queueId: null, draft: false });
  });

  test("the client's error body and junk are no lobby", () => {
    expect(translateLobby({ errorCode: "RESOURCE_NOT_FOUND", httpStatus: 404, message: "Invalid URI format" })).toBeNull();
    expect(translateLobby(null)).toBeNull();
    expect(translateLobby("Lobby")).toBeNull();
  });
});

describe("translateQueueAvailability", () => {
  test("maps queue ids to their availability", () => {
    const map = translateQueueAvailability([
      { id: 420, queueAvailability: "Available", name: "x" },
      { id: 430, queueAvailability: "QueueDisabled" },
    ]);
    expect(map?.get(420)).toBe("Available");
    expect(map?.get(430)).toBe("QueueDisabled");
  });
  test("skips junk entries", () => {
    expect(translateQueueAvailability([null, { id: "x" }, { id: 5, queueAvailability: "Available" }])?.size).toBe(1);
  });
  test("an unknown shape is null, not an empty list", () => {
    expect(translateQueueAvailability(null)).toBeNull();
    expect(translateQueueAvailability({ queues: [] })).toBeNull();
    expect(translateQueueAvailability([{ id: 420 }])).toBeNull();
    expect(translateQueueAvailability([])).toBeNull();
  });
});
