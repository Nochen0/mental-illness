import { describe, expect, test } from "bun:test";
import { translateAccountLoadout, translateWards } from "../src/lcu/translate";

const catalog = [0, 1, 2].map((id) => ({ id, name: `Ward ${id}`, wardImagePath: `/art/${id}.png` }));

describe("translateWards", () => {
  test("keeps owned wards and always the default one", () => {
    const wards = translateWards([...catalog, { id: "junk" }], [{ itemId: 2, owned: true }, { itemId: 1, owned: false }, null]);
    expect(wards).toEqual([
      { id: 0, name: "Ward 0", imagePath: "/art/0.png" },
      { id: 2, name: "Ward 2", imagePath: "/art/2.png" },
    ]);
  });

  test("is null when either list cannot be read", () => {
    expect(translateWards(null, [])).toBeNull();
    expect(translateWards(catalog, null)).toBeNull();
  });
});

describe("translateAccountLoadout", () => {
  test("reads the loadout id and the equipped ward", () => {
    expect(translateAccountLoadout([{ id: "a", loadout: { WARD_SKIN_SLOT: { itemId: 2 } } }])).toEqual({ id: "a", wardId: 2 });
    expect(translateAccountLoadout([{ id: "a", loadout: {} }])).toEqual({ id: "a", wardId: null });
    expect(translateAccountLoadout([])).toBeNull();
  });
});
