import { afterEach, describe, expect, test } from "bun:test";
import type { AutoAcceptPrefs } from "@mental-illness/protocol";
import { PhoneClient } from "../mock/phoneClient";
import { startAgentHarness } from "./agentHarness";
import { untilState } from "./harness";

let h: Awaited<ReturnType<typeof startAgentHarness>>;
afterEach(async () => h.close());

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const setAutoAccept = (phone: PhoneClient, autoAccept: Partial<AutoAcceptPrefs>) => {
  const prefs = phone.state.prefs!;
  return phone.command({ name: "setPrefs", baseRev: prefs.rev, values: { ...prefs.values, autoAccept: { ...prefs.values.autoAccept, ...autoAccept } } });
};

async function inReadyCheck() {
  h.mock.enterLobby();
  h.mock.startSearch();
  await untilState(h.agent.store, (s) => s.phase === "Matchmaking");
  h.mock.foundMatch();
  await untilState(h.agent.store, (s) => s.readyCheck?.state === "inProgress");
}

const accepted = () => untilState(h.agent.store, (s) => s.readyCheck?.playerResponse === "accepted");

describe("auto-accept", () => {
  test("off by default: nothing is accepted", async () => {
    h = await startAgentHarness();
    await inReadyCheck();
    await sleep(150);
    expect(h.mock.readyCheck?.playerResponse).toBe("None");
    expect(h.agent.store.current.autoAcceptAt).toBeNull();
  });

  test("instant accepts at once", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    expect((await setAutoAccept(phone, { mode: "instant" })).ok).toBe(true);
    await inReadyCheck();
    await accepted();
    await untilState(h.agent.store, (s) => s.autoAcceptAt === null);
  });

  test("delayed needs the warning acknowledged", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    expect(await setAutoAccept(phone, { mode: "delayed" })).toMatchObject({ ok: false, error: "invalid" });
    expect(h.agent.prefs.current.values.autoAccept.mode).toBe("off");
  });

  test("delayed fires at the target second of the client's timer", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    await setAutoAccept(phone, { mode: "delayed", delaySeconds: 3, delayedAcknowledged: true });
    await inReadyCheck();
    await phone.until(() => phone.state.autoAcceptAt === 3);
    h.mock.tickReadyCheck();
    h.mock.tickReadyCheck();
    await sleep(100);
    expect(h.mock.readyCheck?.playerResponse).toBe("None");
    h.mock.tickReadyCheck();
    await accepted();
  });

  test("delayed also fires on its own clock between timer updates", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    await setAutoAccept(phone, { mode: "delayed", delaySeconds: 1, delayedAcknowledged: true });
    await inReadyCheck();
    await accepted();
  });

  test("a manual decline cancels the pending accept", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    await setAutoAccept(phone, { mode: "delayed", delaySeconds: 2, delayedAcknowledged: true });
    await inReadyCheck();
    expect((await phone.command({ name: "decline" })).ok).toBe(true);
    await untilState(h.agent.store, (s) => s.autoAcceptAt === null);
    for (let i = 0; i < 3; i++) h.mock.tickReadyCheck();
    await sleep(100);
    expect(h.mock.readyCheck?.playerResponse).toBe("Declined");
  });

  test("turning it off mid-delay cancels", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    await setAutoAccept(phone, { mode: "delayed", delaySeconds: 2, delayedAcknowledged: true });
    await inReadyCheck();
    await phone.until(() => phone.state.autoAcceptAt === 2);
    await setAutoAccept(phone, { mode: "off" });
    await untilState(h.agent.store, (s) => s.autoAcceptAt === null);
    for (let i = 0; i < 3; i++) h.mock.tickReadyCheck();
    await sleep(100);
    expect(h.mock.readyCheck?.playerResponse).toBe("None");
  });
});

describe("prefs sync", () => {
  test("a write reaches every phone; a stale write gets the current prefs back", async () => {
    h = await startAgentHarness();
    const { phone: a } = await h.pairedPhone("a");
    const { phone: b } = await h.pairedPhone("b");
    const base = a.state.prefs!;
    expect((await setAutoAccept(a, { mode: "instant" })).ok).toBe(true);
    await b.until(() => b.state.prefs?.values.autoAccept.mode === "instant");
    expect(b.state.prefs!.rev).toBe(base.rev + 1);

    const stale = await b.command({ name: "setPrefs", baseRev: base.rev, values: base.values });
    expect(stale).toMatchObject({ ok: false, error: "staleRev", data: { kind: "prefs", prefs: { rev: base.rev + 1 } } });
  });

  test("works without the League client", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    h.mock.stop();
    await untilState(h.agent.store, (s) => s.lcu === "disconnected");
    expect((await setAutoAccept(phone, { mode: "instant" })).ok).toBe(true);
    expect(h.agent.store.current.prefs?.values.autoAccept.mode).toBe("instant");
  });

  test("a protocol 1 phone still connects and never sees the new events", async () => {
    h = await startAgentHarness();
    const { phone, creds } = await h.pairedPhone();
    const old = new PhoneClient(h.wsUrl, creds, 1);
    await old.connect();
    await old.until(() => old.seq >= 0);
    await setAutoAccept(phone, { mode: "instant" });
    await inReadyCheck();
    await accepted();
    await old.until(() => old.state.readyCheck?.playerResponse === "accepted");
    const names = old.messages.flatMap((m) => (m.type === "event" ? [m.event.name] : []));
    expect(names).not.toContain("prefs");
    expect(names).not.toContain("autoAccept");
  });

  test("removing the last phone resets the prefs", async () => {
    h = await startAgentHarness();
    const { phone } = await h.pairedPhone();
    await setAutoAccept(phone, { mode: "instant" });
    await h.control("/reset", { method: "POST" });
    await untilState(h.agent.store, (s) => s.prefs?.values.autoAccept.mode === "off");
  });
});
