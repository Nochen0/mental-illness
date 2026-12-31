import { describe, expect, spyOn, test } from "bun:test";
import { writeFile } from "node:fs/promises";
import { startHarness, untilState } from "./harness";

describe("LcuConnection", () => {
  test("connects, syncs the phase and follows later events", async () => {
    const h = await startHarness();
    try {
      await untilState(h.store, (s) => s.lcu === "connected");
      h.mock.enterLobby();
      await untilState(h.store, (s) => s.phase === "Lobby");
    } finally {
      await h.close();
    }
  });

  test("a client that is not running is waited for, never an exit", async () => {
    const h = await startHarness({ writeLockfile: false });
    try {
      await Bun.sleep(150);
      expect(h.store.current.lcu).toBe("disconnected");
      await h.mock.writeLockfile(h.lockfilePath);
      await untilState(h.store, (s) => s.lcu === "connected");
    } finally {
      await h.close();
    }
  });

  test("joining mid-draft reads the current session", async () => {
    const h = await startHarness({ start: false });
    try {
      h.mock.startChampSelect();
      h.mock.beginBanPick();
      h.conn.start();
      const state = await untilState(h.store, (s) => s.lcu === "connected");
      expect(state.phase).toBe("ChampSelect");
      expect(state.queueId).toBe(420);
      expect(state.champSelect).toMatchObject({ supported: true, localCellId: 2, phase: "banPick" });
    } finally {
      await h.close();
    }
  });

  test("joining mid ready check reads it too", async () => {
    const h = await startHarness({ start: false });
    try {
      h.mock.foundMatch();
      h.conn.start();
      const state = await untilState(h.store, (s) => s.lcu === "connected");
      expect(state.phase).toBe("ReadyCheck");
      expect(state.readyCheck).toMatchObject({ state: "inProgress", canAccept: true });
    } finally {
      await h.close();
    }
  });

  test("a client restart (new port, new password) is picked up from the new lockfile", async () => {
    const h = await startHarness();
    try {
      await untilState(h.store, (s) => s.lcu === "connected");
      const oldPort = h.mock.port;
      await h.mock.restart("another-password");
      await untilState(h.store, (s) => s.lcu === "disconnected");
      await h.mock.writeLockfile(h.lockfilePath);
      expect(h.mock.port).not.toBe(oldPort);
      h.mock.enterLobby();
      const state = await untilState(h.store, (s) => s.lcu === "connected" && s.phase === "Lobby");
      expect(state.lcu).toBe("connected");
    } finally {
      await h.close();
    }
  });

  test("a stale lockfile password (401) is retried with the lockfile re-read", async () => {
    const h = await startHarness({ writeLockfile: false });
    try {
      await writeFile(h.lockfilePath, `LeagueClient:1:${h.mock.port}:wrong:https`);
      await Bun.sleep(150);
      expect(h.store.current.lcu).toBe("disconnected");
      await h.mock.writeLockfile(h.lockfilePath);
      await untilState(h.store, (s) => s.lcu === "connected");
    } finally {
      await h.close();
    }
  });

  test("losing the client clears everything we knew about it", async () => {
    const h = await startHarness();
    try {
      h.mock.startChampSelect();
      await untilState(h.store, (s) => s.champSelect !== null);
      await h.mock.restart("x");
      const state = await untilState(h.store, (s) => s.lcu === "disconnected");
      expect(state).toMatchObject({ phase: "None", champSelect: null, readyCheck: null, queueId: null });
    } finally {
      await h.close();
    }
  });

  test("noise events and unknown phases change nothing", async () => {
    const h = await startHarness();
    try {
      await untilState(h.store, (s) => s.lcu === "connected");
      const before = h.store.current;
      h.mock.emit("/lol-clash/v1/time", "Update", Date.now());
      h.mock.emit("/lol-gameflow/v1/gameflow-phase", "Update", "SomeFuturePhase");
      h.mock.emit("/lol-champ-select/v1/session", "Update", { garbage: true });
      h.mock.enterLobby();
      await untilState(h.store, (s) => s.phase === "Lobby");
      // entering a lobby fills in the phase and the lobby; the noise changed nothing else
      expect({ ...h.store.current, phase: "None", lobby: before.lobby }).toEqual(before);
    } finally {
      await h.close();
    }
  });

  test("the mirrored session URI is not double counted", async () => {
    const h = await startHarness();
    try {
      await untilState(h.store, (s) => s.lcu === "connected");
      h.mock.startChampSelect();
      await untilState(h.store, (s) => s.champSelect !== null);
      h.mock.beginBanPick();
      await untilState(h.store, (s) => s.champSelect?.supported === true && s.champSelect.phase === "banPick");
      const timers = h.events.filter((e) => e.name === "timer");
      expect(timers).toHaveLength(1);
    } finally {
      await h.close();
    }
  });

  test("resync re-reads state the events missed", async () => {
    const h = await startHarness();
    try {
      await untilState(h.store, (s) => s.lcu === "connected");
      h.mock.phase = "Lobby";
      expect(h.store.current.phase).toBe("None");
      await h.conn.resync();
      expect(h.store.current.phase).toBe("Lobby");
    } finally {
      await h.close();
    }
  });

  test("overlapping resyncs don't undo a newer event", async () => {
    const h = await startHarness();
    try {
      await untilState(h.store, (s) => s.lcu === "connected");
      const slow = Promise.withResolvers<string>();
      const getPhase = spyOn(h.conn.api!, "getPhase").mockImplementationOnce(() => slow.promise);
      const first = h.conn.resync();
      h.mock.enterLobby();
      await untilState(h.store, (s) => s.phase === "Lobby");
      const second = h.conn.resync();
      await Bun.sleep(100);
      slow.resolve("None");
      await Promise.all([first, second]);
      getPhase.mockRestore();
      expect(h.store.current.phase).toBe("Lobby");
    } finally {
      await h.close();
    }
  });

  test("the lobby is read at connect, followed, and dropped when it is deleted", async () => {
    const h = await startHarness({ start: false });
    try {
      h.mock.enterLobby({ queueId: 440 }, 3);
      h.conn.start();
      const state = await untilState(h.store, (s) => s.lcu === "connected" && s.lobby !== null);
      expect(state.lobby).toMatchObject({ queueId: 440, draft: true });
      expect(state.lobby?.members).toHaveLength(3);
      h.mock.updateLobby((l) => (l.gameConfig.queueId = 450));
      await untilState(h.store, (s) => s.lobby?.queueId === 450);
      h.mock.leaveLobby();
      await untilState(h.store, (s) => s.lobby === null);
    } finally {
      await h.close();
    }
  });

  test("lobby members get the names the client leaves empty", async () => {
    const h = await startHarness();
    try {
      await untilState(h.store, (s) => s.lcu === "connected");
      h.mock.enterLobby({}, 3);
      const names = (s: typeof h.store.current) => s.lobby?.members.map((m) => m.name).join();
      await untilState(h.store, (s) => names(s) === "Me,Friend 1,Friend 2");
      h.mock.leaveLobby();
      await untilState(h.store, (s) => s.lobby === null);
    } finally {
      await h.close();
    }
  });

  test("resync re-reads a lobby the events missed", async () => {
    const h = await startHarness();
    try {
      await untilState(h.store, (s) => s.lcu === "connected");
      h.mock.lobby = JSON.parse(JSON.stringify({ canStartActivity: true, gameConfig: { queueId: 420 }, localMember: { puuid: "a", isLeader: true }, members: [{ puuid: "a" }] }));
      expect(h.store.current.lobby).toBeNull();
      await h.conn.resync();
      expect(h.store.current.lobby).toMatchObject({ queueId: 420, isLeader: true });
    } finally {
      await h.close();
    }
  });

  test("stop resolves even while waiting for a client", async () => {
    const h = await startHarness({ writeLockfile: false });
    await Bun.sleep(30);
    await h.close();
  });
});
