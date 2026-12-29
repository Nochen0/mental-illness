import { afterEach, expect, setSystemTime, test } from "bun:test";
import { translateChampSelect } from "../src/lcu/translate";
import { AgentStore } from "../src/state/store";
import { rankedDraft, withTimer } from "./sessions";

afterEach(() => {
  setSystemTime();
});

test("a snapshot's champ select timer has run on since the client last reported it", () => {
  const start = Date.now();
  const store = new AgentStore();
  const msLeft = () => {
    const cs = store.snapshot().champSelect;
    return cs?.supported ? cs.msLeft : null;
  };
  setSystemTime(start);
  store.update({ champSelect: translateChampSelect(withTimer(rankedDraft(), "BAN_PICK", 25000)) });
  setSystemTime(start + 4000);
  store.update({ autoAcceptAt: 3 });
  expect(msLeft()).toBe(21000);
  setSystemTime(start + 60_000);
  expect(msLeft()).toBe(0);
});
