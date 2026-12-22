import { describe, expect, test } from "bun:test";
import { chromaLabel, ownedFirst, skinIndexOf, skinNumber } from "../src/champions/skins";

const skin = (id: number, unlocked: boolean, chromaIds: number[] = []) => ({
  id, name: `Skin ${id}`, unlocked, chromas: chromaIds.map((c) => ({ id: c, name: "", unlocked: true, colors: [] })),
});

describe("skins", () => {
  const skins = ownedFirst([skin(103000, true), skin(103001, false), skin(103007, true, [103058])]);

  test("usable skins come first, in the client's order", () => {
    expect(skins.map((s) => s.id)).toEqual([103000, 103007, 103001]);
  });

  test("a chroma shows its skin's page; an unknown id shows the first", () => {
    expect(skinIndexOf(skins, 103058)).toBe(1);
    expect(skinIndexOf(skins, 0)).toBe(0);
    expect(skinNumber(103007)).toBe(7);
  });

  test("a chroma's label drops its skin's name", () => {
    expect(chromaLabel("Nemesis Jax Sand Cream", "Nemesis Jax")).toBe("Sand Cream");
    expect(chromaLabel("Arcade Ahri (Ruby)", "Arcade Ahri")).toBe("Ruby");
    expect(chromaLabel("Ruby", "Arcade Ahri")).toBe("Ruby");
  });
});
