import { afterEach, expect, test } from "bun:test";
import { probePc } from "../src/connection/probe";
import { startAgentHarness } from "../../agent/test/agentHarness";

let h: Awaited<ReturnType<typeof startAgentHarness>> | null = null;
afterEach(async () => {
  await h?.close();
  h = null;
});

test("a running agent is online, a closed port is offline", async () => {
  h = await startAgentHarness();
  expect(await probePc(h.wsUrl)).toBe(true);
  expect(await probePc("ws://127.0.0.1:1")).toBe(false);
});

test("a PC that never answers is offline after the timeout", async () => {
  const hang: typeof fetch = ((_: unknown, init?: RequestInit) =>
    new Promise((_, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("aborted"))))) as typeof fetch;
  expect(await probePc("ws://10.255.255.1:8765", 30, hang)).toBe(false);
});
