import { afterEach, describe, expect, test } from "bun:test";
import type { AgentState } from "@mental-illness/protocol";
import { startMockGame, type MockGameStage } from "../mock/gameServer";
import { GameWatcher } from "../src/game/watcher";
import { silentLogger } from "../src/log";
import { AgentStore } from "../src/state/store";
import { untilState } from "./harness";

let game: ReturnType<typeof startMockGame>;
let watcher: GameWatcher;
afterEach(() => {
  watcher.stop();
  game.stop();
});

function start(stage: MockGameStage = "loading", giveUpMs?: number) {
  game = startMockGame({ stage });
  const store = new AgentStore();
  const seen: AgentState["game"][] = [];
  store.subscribe((events) => {
    for (const e of events) if (e.name === "game") seen.push(e.game);
  });
  watcher = new GameWatcher({ store, port: game.port, logger: silentLogger, pollMs: 20, giveUpMs });
  watcher.start();
  return { store, seen };
}

describe("game watcher", () => {
  test("loading, then running, then no more requests", async () => {
    const { store, seen } = start();
    store.update({ phase: "InProgress" });
    await untilState(store, (s) => s.game === "loading");
    game.setStage("running");
    await untilState(store, (s) => s.game === "running");
    const asked = game.requests;
    await Bun.sleep(100);
    expect(game.requests).toBe(asked);
    expect(seen).toEqual(["loading", "running"]);
  });

  test("a match already running is never reported as loading", async () => {
    const { store, seen } = start("running");
    store.update({ phase: "InProgress" });
    await untilState(store, (s) => s.game === "running");
    expect(seen).toEqual(["running"]);
  });

  test("leaving the game clears it and stops asking", async () => {
    const { store } = start();
    store.update({ phase: "InProgress" });
    await untilState(store, (s) => s.game === "loading");
    store.update({ phase: "WaitingForStats" });
    expect(store.current.game).toBeNull();
    await Bun.sleep(50);
    const asked = game.requests;
    await Bun.sleep(100);
    expect(game.requests).toBe(asked);
  });

  test("a reply that arrives after the game was left is dropped", async () => {
    const { store, seen } = start("running");
    store.update({ phase: "InProgress" });
    store.update({ phase: "None" });
    await Bun.sleep(100);
    expect(seen).toEqual([]);
  });

  test("gives up on a match that never reports a start", async () => {
    const { store, seen } = start("loading", 60);
    store.update({ phase: "InProgress" });
    await untilState(store, (s) => s.game === "loading");
    await untilState(store, (s) => s.game === null);
    expect(seen).toEqual(["loading", null]);
  });
});
