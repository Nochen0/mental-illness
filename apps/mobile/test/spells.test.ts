import { describe, expect, test } from "bun:test";
import { canPick, chooseSpell, lockedSlot, spellById, SPELLS, spellIconUrl } from "../src/spells/spells";

describe("chooseSpell", () => {
  test("replaces the spell in the chosen slot", () => {
    expect(chooseSpell([4, 14], 0, 7)).toEqual([7, 14]);
    expect(chooseSpell([4, 14], 1, 12)).toEqual([4, 12]);
  });
  test("choosing the other slot's spell swaps the two", () => {
    expect(chooseSpell([4, 14], 0, 14)).toEqual([14, 4]);
    expect(chooseSpell([4, 14], 1, 4)).toEqual([14, 4]);
  });
  test("choosing what the slot already has changes nothing", () => {
    expect(chooseSpell([4, 14], 0, 4)).toEqual([4, 14]);
  });
  test("an unknown other slot is filled so both ids are valid", () => {
    expect(chooseSpell([0, 0], 0, 4)).toEqual([4, 14]);
    expect(chooseSpell([0, 0], 1, 14)).toEqual([4, 14]);
    const [a, b] = chooseSpell([0, 14], 1, 14);
    expect(a).toBeGreaterThan(0);
    expect(a).not.toBe(b);
  });
});

describe("lockedSlot", () => {
  test("the jungler's Smite slot is locked, wherever it is", () => {
    expect(lockedSlot([11, 4], "jungle")).toBe(0);
    expect(lockedSlot([4, 11], "jungle")).toBe(1);
  });
  test("nothing is locked for other roles, or without Smite", () => {
    expect(lockedSlot([11, 4], "middle")).toBeNull();
    expect(lockedSlot([11, 4], "")).toBeNull();
    expect(lockedSlot([4, 14], "jungle")).toBeNull();
  });
});

describe("spells", () => {
  test("ids are unique and icons come from the current version", () => {
    expect(new Set(SPELLS.map((s) => s.id)).size).toBe(SPELLS.length);
    expect(spellIconUrl("16.24.1", spellById(4)!)).toBe("https://ddragon.leagueoflegends.com/cdn/16.24.1/img/spell/SummonerFlash.png");
    expect(spellById(999)).toBeUndefined();
  });
});

describe("canPick", () => {
  test("only the jungler, or an unknown role, can take Smite", () => {
    expect(canPick(11, "jungle")).toBe(true);
    expect(canPick(11, "")).toBe(true);
    expect(canPick(11, "middle")).toBe(false);
    expect(canPick(11, "utility")).toBe(false);
  });
  test("other spells are open to every role", () => {
    expect(canPick(4, "middle")).toBe(true);
  });
});
