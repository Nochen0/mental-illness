import { describe, expect, test } from "bun:test";
import { chromaChoices, parseChromaPreviews } from "../src/champions/chromas";

const chroma = (id: number, unlocked: boolean) => ({ id, name: `Arcade Ahri (C${id})`, unlocked, colors: ["#fff"] });
const skin = (unlocked: boolean, chromas: ReturnType<typeof chroma>[]) => ({ id: 103007, name: "Arcade Ahri", unlocked, chromas });

describe("chromas", () => {
  test("lists the skin itself and only owned chromas", () => {
    const choices = chromaChoices(skin(true, [chroma(103058, true), chroma(103059, false)]));
    expect(choices.map((c) => [c.id, c.label])).toEqual([[103007, "Default"], [103058, "C103058"]]);
  });

  test("nothing to pick without an owned chroma", () => {
    expect(chromaChoices(skin(true, [chroma(103058, false)]))).toEqual([]);
  });

  test("preview urls follow the client's asset paths, lowercased", () => {
    const previews = parseChromaPreviews({ skins: [{ id: 103007, chromaPath: "/lol-game-data/assets/ASSETS/A.png", chromas: [{ id: 103058, chromaPath: "/lol-game-data/assets/ASSETS/B.png" }] }, { id: 103000 }] });
    expect(Object.keys(previews)).toEqual(["103007", "103058"]);
    expect(previews[103058]).toEndWith("/global/default/assets/b.png");
  });
});
