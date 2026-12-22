import { describe, expect, test } from "bun:test";
import type { ChampSelect } from "@mental-illness/protocol";
import { checkAction, checkSwap } from "../src/champSelect/guards";
import { translateChampSelect } from "../src/lcu/translate";
import { patchAction, patchPlayer, rankedDraft, withSwaps, withTimer } from "./sessions";

const cs = (raw: unknown): ChampSelect => translateChampSelect(raw) as ChampSelect;

describe("checkAction", () => {
  test("allows a ban on my in-progress ban", () => {
    const r = checkAction(cs(rankedDraft()), { kind: "ban", actionId: 2, championId: 119 });
    expect(r.ok).toBe(true);
  });

  test("allows a hover on my in-progress action", () => {
    expect(checkAction(cs(rankedDraft()), { kind: "hover", actionId: 2, championId: 119 }).ok).toBe(true);
  });

  test("rejects a pick while only the ban is in progress", () => {
    expect(checkAction(cs(rankedDraft()), { kind: "pick", actionId: 14, championId: 236 })).toEqual({
      ok: false,
      error: "notYourTurn",
    });
  });

  test("allows declaring intent: a hover on my pending pick, in planning or the ban phase", () => {
    expect(checkAction(cs(rankedDraft()), { kind: "hover", actionId: 14, championId: 236 }).ok).toBe(true);
    expect(checkAction(cs(withTimer(rankedDraft(), "PLANNING", 10000)), { kind: "hover", actionId: 14, championId: 236 }).ok).toBe(true);
  });

  test("a pending pick can be hovered but not locked in", () => {
    expect(checkAction(cs(rankedDraft()), { kind: "pick", actionId: 14, championId: 236 })).toEqual({ ok: false, error: "notYourTurn" });
  });

  test("bans do not work in planning even though the client reports the ban in progress", () => {
    const planning = cs(withTimer(rankedDraft(), "PLANNING", 10000));
    expect(checkAction(planning, { kind: "ban", actionId: 2, championId: 119 })).toEqual({ ok: false, error: "notYourTurn" });
    expect(checkAction(planning, { kind: "hover", actionId: 2, championId: 119 })).toEqual({ ok: false, error: "notYourTurn" });
  });

  test("a teammate's hovered champion cannot be banned when the queue forbids it", () => {
    const hovered = patchPlayer(rankedDraft(), 0, { championPickIntent: 150 });
    expect(checkAction(cs(hovered), { kind: "ban", actionId: 2, championId: 150 })).toEqual({ ok: false, error: "championUnavailable" });
    const allowed = { ...hovered, disallowBanningTeammateHoveredChampions: false };
    expect(checkAction(cs(allowed), { kind: "ban", actionId: 2, championId: 150 }).ok).toBe(true);
  });

  test("rejects an action that is already completed", () => {
    const s = patchAction(rankedDraft(), 2, { completed: true, isInProgress: false, championId: 119 });
    expect(checkAction(cs(s), { kind: "ban", actionId: 2, championId: 91 })).toEqual({ ok: false, error: "notYourTurn" });
  });

  test("rejects an action id that is not mine", () => {
    expect(checkAction(cs(rankedDraft()), { kind: "ban", actionId: 3, championId: 1 })).toEqual({
      ok: false,
      error: "actionNotFound",
    });
  });

  test("rejects the wrong type for the action", () => {
    expect(checkAction(cs(rankedDraft()), { kind: "pick", actionId: 2, championId: 1 })).toEqual({
      ok: false,
      error: "typeMismatch",
    });
  });

  test("rejects a champion that is already banned or picked", () => {
    const s = patchAction(rankedDraft(), 1, { completed: true, isInProgress: false, championId: 17 });
    expect(checkAction(cs(s), { kind: "ban", actionId: 2, championId: 17 })).toEqual({
      ok: false,
      error: "championUnavailable",
    });
  });

  test("rejects outside champ select and in unsupported modes", () => {
    expect(checkAction(null, { kind: "ban", actionId: 2, championId: 1 })).toEqual({ ok: false, error: "notInChampSelect" });
    const blind = cs(rankedDraft({ queueId: 430 }));
    expect(checkAction(blind, { kind: "ban", actionId: 2, championId: 1 })).toEqual({ ok: false, error: "unsupportedMode" });
  });
});

describe("checkSwap", () => {
  const withOffer = (state: string) => cs(withSwaps(rankedDraft(), "pickOrderSwaps", [{ id: 1, cellId: 3, state }]));

  test.each([
    ["request", "AVAILABLE"],
    ["cancel", "SENT"],
    ["accept", "RECEIVED"],
    ["decline", "RECEIVED"],
  ] as const)("%s is allowed on %s", (op, state) => {
    expect(checkSwap(withOffer(state), { kind: "pickOrder", op, id: 1 }).ok).toBe(true);
  });

  test.each([
    ["request", "SENT"],
    ["request", "INVALID"],
    ["cancel", "AVAILABLE"],
    ["accept", "AVAILABLE"],
    ["decline", "SENT"],
    ["request", "SOMETHING_NEW"],
  ] as const)("%s is refused on %s", (op, state) => {
    expect(checkSwap(withOffer(state), { kind: "pickOrder", op, id: 1 })).toEqual({ ok: false, error: "swapUnavailable" });
  });

  test("an unknown id, or the other kind's list, is refused", () => {
    expect(checkSwap(withOffer("AVAILABLE"), { kind: "pickOrder", op: "request", id: 9 })).toEqual({ ok: false, error: "swapUnavailable" });
    expect(checkSwap(withOffer("AVAILABLE"), { kind: "trade", op: "request", id: 1 })).toEqual({ ok: false, error: "swapUnavailable" });
  });

  test("a position swap is looked up in its own list", () => {
    const open = cs(withSwaps(rankedDraft(), "positionSwaps", [{ id: 2, cellId: 3, state: "AVAILABLE" }]));
    expect(checkSwap(open, { kind: "position", op: "request", id: 2 }).ok).toBe(true);
    expect(checkSwap(open, { kind: "trade", op: "request", id: 2 })).toEqual({ ok: false, error: "swapUnavailable" });
  });

  test("needs a supported champ select", () => {
    expect(checkSwap(null, { kind: "trade", op: "request", id: 0 })).toEqual({ ok: false, error: "notInChampSelect" });
    expect(checkSwap({ supported: false, queueId: 450 }, { kind: "trade", op: "request", id: 0 })).toEqual({ ok: false, error: "unsupportedMode" });
  });
});
