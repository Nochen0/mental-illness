import { describe, expect, test } from "bun:test";
import type { RunePage } from "@mental-illness/protocol";
import { buildEntries, defaultKey } from "../src/runes/entries";
import { parseRuneTrees, pickPerk, pickShard, sameDraft, setPrimary, setSub, type RuneDraft, type RuneTree } from "../src/runes/runes";

const perk = (id: number) => ({ id, name: `p${id}`, icon: `i${id}` });
const tree = (id: number): RuneTree => ({
  id,
  name: `t${id}`,
  icon: `t${id}.png`,
  slots: [0, 1, 2, 3].map((row) => [1, 2, 3].map((n) => perk(id * 100 + row * 10 + n))),
});
const trees = [tree(80), tree(81), tree(82)];
const draft: RuneDraft = { primaryStyleId: 80, subStyleId: 81, perkIds: [8001, 8011, 8021, 8031, 8111, 8121, 5008, 5008, 5011] };

describe("setPrimary", () => {
  test("a new primary tree takes each row's first perk and keeps the rest", () => {
    const next = setPrimary(draft, trees, 82);
    expect(next.primaryStyleId).toBe(82);
    expect(next.perkIds.slice(0, 4)).toEqual([8201, 8211, 8221, 8231]);
    expect(next.perkIds.slice(4)).toEqual(draft.perkIds.slice(4));
  });
  test("taking the secondary tree as primary moves the secondary elsewhere", () => {
    const next = setPrimary(draft, trees, 81);
    expect(next.primaryStyleId).toBe(81);
    expect(next.subStyleId).toBe(80);
    expect(next.perkIds.slice(4, 6)).toEqual([8011, 8021]);
  });
  test("the current primary or an unknown tree changes nothing", () => {
    expect(setPrimary(draft, trees, 80)).toBe(draft);
    expect(setPrimary(draft, trees, 99)).toBe(draft);
  });
});

describe("setSub", () => {
  test("a new secondary tree starts with the first perk of its first two minor rows", () => {
    const next = setSub(draft, trees, 82);
    expect(next.subStyleId).toBe(82);
    expect(next.perkIds.slice(4, 6)).toEqual([8211, 8221]);
  });
  test("the primary tree cannot be the secondary", () => {
    expect(setSub(draft, trees, 80)).toBe(draft);
  });
});

describe("pickPerk", () => {
  test("a primary perk replaces the one in its row", () => {
    expect(pickPerk(draft, trees, 8002).perkIds[0]).toBe(8002);
    expect(pickPerk(draft, trees, 8023).perkIds.slice(0, 4)).toEqual([8001, 8011, 8023, 8031]);
  });
  test("a secondary perk replaces the pick in the same row", () => {
    expect(pickPerk(draft, trees, 8112).perkIds.slice(4, 6)).toEqual([8112, 8121]);
    expect(pickPerk(draft, trees, 8122).perkIds.slice(4, 6)).toEqual([8111, 8122]);
  });
  test("a secondary perk from the third row drops the oldest pick", () => {
    expect(pickPerk(draft, trees, 8131).perkIds.slice(4, 6)).toEqual([8121, 8131]);
  });
  test("the secondary keystone row and an already chosen perk do nothing", () => {
    expect(pickPerk(draft, trees, 8101)).toBe(draft);
    expect(pickPerk(draft, trees, 8111)).toBe(draft);
  });
});

describe("pickShard", () => {
  test("sets the shard of a row, only to one that row offers", () => {
    expect(pickShard(draft, 0, 5007).perkIds[6]).toBe(5007);
    expect(pickShard(draft, 2, 5013).perkIds[8]).toBe(5013);
    expect(pickShard(draft, 0, 5013)).toBe(draft);
  });
});

test("sameDraft compares trees and perks", () => {
  expect(sameDraft(draft, { ...draft, perkIds: [...draft.perkIds] })).toBe(true);
  expect(sameDraft(draft, pickShard(draft, 0, 5007))).toBe(false);
  expect(sameDraft(draft, { ...draft, subStyleId: 82 })).toBe(false);
});

describe("parseRuneTrees", () => {
  const raw = (id: number) => ({ id, name: `t${id}`, icon: `i${id}`, slots: [0, 1, 2, 3].map(() => ({ runes: [{ id: id + 1, name: "r", icon: "x" }] })) });
  test("keeps well-formed trees and skips the rest", () => {
    const parsed = parseRuneTrees([raw(1), raw(2), { id: 3, name: "bad", icon: "x", slots: [] }, "junk"]);
    expect(parsed?.map((t) => t.id)).toEqual([1, 2]);
  });
  test("is null when it is not a list of trees", () => {
    expect(parseRuneTrees({})).toBeNull();
    expect(parseRuneTrees([raw(1)])).toBeNull();
  });
});

describe("page entries", () => {
  const page = (id: number, over: Partial<RunePage> = {}): RunePage => ({ id, name: `Page ${id}`, primaryStyleId: 80, subStyleId: 81, selectedPerkIds: draft.perkIds as number[], isCurrent: false, isValid: true, isEditable: true, ...over });
  const rec = (name: string | null) => ({ name, primaryStyleId: 80, subStyleId: 81, selectedPerkIds: draft.perkIds as number[] });

  test("recommendations come first and are named by the client or numbered", () => {
    const entries = buildEntries([rec("Combo damage"), rec(null)], [page(1)]);
    expect(entries.map((e) => [e.kind, e.name])).toEqual([["recommended", "Combo damage"], ["recommended", "Recommended 2"], ["mine", "Page 1"]]);
  });
  test("the scratch page and unusable pages are not listed", () => {
    const entries = buildEntries([], [page(1, { name: "Mobile" }), page(2, { isValid: false }), page(3, { selectedPerkIds: [1] }), page(4)]);
    expect(entries.map((e) => e.pageId)).toEqual([4]);
  });
  test("the default is the first recommendation, else the page the client has selected", () => {
    const mine = [page(1), page(2, { isCurrent: true })];
    expect(defaultKey(buildEntries([rec(null)], mine), mine)).toBe("rec:0");
    expect(defaultKey(buildEntries([], mine), mine)).toBe("page:2");
    expect(defaultKey([], [])).toBeNull();
  });
});
