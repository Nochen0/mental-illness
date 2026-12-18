import { describe, expect, test } from "bun:test";
import type { ChampSelect } from "@mental-illness/protocol";
import { checkAction } from "../src/champSelect/guards";
import { translateChampSelect } from "../src/lcu/translate";
import { patchAction, patchPlayer, rankedDraft, withTimer } from "./sessions";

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
