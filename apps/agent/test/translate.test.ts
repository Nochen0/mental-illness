import { describe, expect, test } from "bun:test";
import { translatePhase, translateReadyCheck } from "../src/lcu/translate";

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
