import { describe, expect, test } from "bun:test";
import { defaultPcPrefs } from "@mental-illness/protocol";
import { parseStored, withDefaults } from "../src/settings/normalize";
import { rebasePrefs } from "../src/settings/rebase";

describe("stored phone settings", () => {
  const defaults = { keepScreenOn: true, matchFoundAlerts: true, nested: { level: 2 } };
  test("keeps values of the right type and fills the rest", () => {
    expect(withDefaults(defaults, { keepScreenOn: false, matchFoundAlerts: "no", nested: { level: 5 }, extra: 1 })).toEqual({ keepScreenOn: false, matchFoundAlerts: true, nested: { level: 5 } });
  });
  test("missing, broken or foreign files give the defaults", () => {
    expect(parseStored(defaults, null)).toEqual(defaults);
    expect(parseStored(defaults, "{oops")).toEqual(defaults);
    expect(parseStored(defaults, "[1,2]")).toEqual(defaults);
  });
});

describe("rebasing a PC prefs edit after staleRev", () => {
  const base = defaultPcPrefs();
  test("keeps the other phone's change and applies only mine", () => {
    const theirs = { autoAccept: { ...base.autoAccept, mode: "instant" as const } };
    const mine = { autoAccept: { ...base.autoAccept, delaySeconds: 5 } };
    expect(rebasePrefs(theirs, base, mine).autoAccept).toEqual({ mode: "instant", delaySeconds: 5, delayedAcknowledged: false });
  });
  test("my change wins on the same field", () => {
    const theirs = { autoAccept: { ...base.autoAccept, mode: "instant" as const } };
    const mine = { autoAccept: { ...base.autoAccept, mode: "off" as const } };
    expect(rebasePrefs(theirs, base, { autoAccept: { ...mine.autoAccept, mode: "delayed", delayedAcknowledged: true } }).autoAccept.mode).toBe("delayed");
  });
});
