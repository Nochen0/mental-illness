import { describe, expect, test } from "bun:test";
import { translateSpellKeys } from "../src/lcu/translate";

describe("translateSpellKeys", () => {
  test("reads the two slot bindings wherever they are nested", () => {
    expect(translateSpellKeys({ GameEvents: { evtCastAvatarSpell1: "[D]", evtCastAvatarSpell2: "[F]" } })).toEqual(["D", "F"]);
    expect(translateSpellKeys({ data: { settings: { evtCastAvatarSpell1: "[Q]", evtCastAvatarSpell2: "[Space]" } } })).toEqual(["Q", "Space"]);
  });
  test("joins modifier keys", () => {
    expect(translateSpellKeys({ evtCastAvatarSpell1: "[Ctrl][D]", evtCastAvatarSpell2: "[F]" })).toEqual(["Ctrl+D", "F"]);
  });
  test("an unbound slot, a missing event or an unexpected body is unknown, never a guess", () => {
    expect(translateSpellKeys({ evtCastAvatarSpell1: "[<Unbound>]", evtCastAvatarSpell2: "" })).toEqual([null, null]);
    expect(translateSpellKeys({ evtCastAvatarSpell1: "[D]" })).toEqual(["D", null]);
    expect(translateSpellKeys({ evtSmartCastAvatarSpell1: "[D]" })).toEqual([null, null]);
    expect(translateSpellKeys(null)).toEqual([null, null]);
    expect(translateSpellKeys("nope")).toEqual([null, null]);
    expect(translateSpellKeys({ evtCastAvatarSpell1: 4 })).toEqual([null, null]);
  });
});
