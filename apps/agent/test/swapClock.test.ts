import { describe, expect, test } from "bun:test";
import type { SupportedChampSelect } from "@mental-illness/protocol";
import { SwapClock } from "../src/champSelect/swapClock";
import { toChampSelect, parseSession } from "../src/lcu/translate/champSelect";
import { rankedDraft, withSwaps } from "./sessions";

const select = (state: string) => toChampSelect(parseSession(withSwaps(rankedDraft(), "positionSwaps", [{ id: 1, cellId: 3, state }]))!);
const left = (clock: SwapClock, state: string) => (clock.stamp(select(state)) as SupportedChampSelect).positionSwaps[0]!.msLeft;

describe("SwapClock", () => {
  test("a pending swap counts down from 15s and restarts when it is asked again", () => {
    let now = 1000;
    const clock = new SwapClock(() => now);
    expect(left(clock, "SENT")).toBe(15000);
    now += 4000;
    expect(left(clock, "SENT")).toBe(11000);
    expect(left(clock, "AVAILABLE")).toBeUndefined();
    expect(left(clock, "SENT")).toBe(15000);
    now += 20000;
    expect(left(clock, "SENT")).toBe(0);
  });

  test("leaving champ select forgets it", () => {
    let now = 0;
    const clock = new SwapClock(() => now);
    left(clock, "RECEIVED");
    clock.stamp(null);
    now = 5000;
    expect(left(clock, "RECEIVED")).toBe(15000);
  });
});
