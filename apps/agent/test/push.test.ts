import { afterEach, describe, expect, test } from "bun:test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { acceptFromPush } from "../../mobile/src/alerts/accept";
import { keepPushRegistered, type PushWanted } from "../../mobile/src/alerts/register";
import { Session, type PairingBook } from "../../mobile/src/connection/session";
import { startAgentHarness } from "./agentHarness";
import { untilState } from "./harness";

type Push = { to: string; title: string; body: string; categoryId?: string; data: { kind: string; deviceId: string } };

let h: Awaited<ReturnType<typeof startAgentHarness>>;
let expo: ReturnType<typeof fakeExpo>;
const cleanup: (() => void)[] = [];
afterEach(async () => {
  for (const stop of cleanup.splice(0)) stop();
  await h.close();
  expo.server.stop(true);
});

function fakeExpo() {
  const sent: Push[] = [];
  const reply = { error: null as string | null };
  const server = Bun.serve({
    port: 0,
    async fetch(req) {
      const messages = (await req.json()) as Push[];
      sent.push(...messages);
      return Response.json({ data: messages.map(() => (reply.error ? { status: "error", details: { error: reply.error } } : { status: "ok" })) });
    },
  });
  return { server, sent, reply, url: `http://127.0.0.1:${server.port}` };
}

const start = async () => {
  expo = fakeExpo();
  h = await startAgentHarness({ pushUrl: expo.url, settings: { gamePort: 1 } });
};

const TOKEN = "ExponentPushToken[abc]";
const both = { matchFound: true, gameStarted: true };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const eventually = async (check: () => boolean) => {
  for (let i = 0; i < 200 && !check(); i++) await sleep(10);
  expect(check()).toBe(true);
};

async function inReadyCheck() {
  h.mock.enterLobby();
  h.mock.startSearch();
  await untilState(h.agent.store, (s) => s.phase === "Matchmaking");
  h.mock.foundMatch();
  await untilState(h.agent.store, (s) => s.readyCheck?.state === "inProgress");
}

async function loadGame() {
  h.agent.store.update({ phase: "InProgress", game: "loading" });
  h.agent.store.update({ game: "running" });
}

describe("push notifications", () => {
  test("a ready check and a finished loading screen are each pushed once", async () => {
    await start();
    const { phone, creds } = await h.pairedPhone();
    expect((await phone.command({ name: "setPush", token: TOKEN, ...both })).ok).toBe(true);
    await inReadyCheck();
    h.mock.tickReadyCheck();
    h.mock.tickReadyCheck();
    await eventually(() => expo.sent.length === 1);
    expect(expo.sent[0]).toMatchObject({ to: TOKEN, title: "Match found", categoryId: "match-found", data: { kind: "matchFound", deviceId: creds.deviceId } });
    await loadGame();
    await eventually(() => expo.sent.length === 2);
    expect(expo.sent[1]).toMatchObject({ title: "Match started", data: { kind: "gameStarted" } });
  });

  test("a match already running is not announced", async () => {
    await start();
    const { phone } = await h.pairedPhone();
    await phone.command({ name: "setPush", token: TOKEN, ...both });
    h.agent.store.update({ phase: "InProgress", game: "running" });
    await sleep(100);
    expect(expo.sent).toHaveLength(0);
  });

  test("a turned-off kind is not sent, and auto-accept drops the Accept button", async () => {
    await start();
    const { phone } = await h.pairedPhone();
    await phone.command({ name: "setPush", token: TOKEN, matchFound: true, gameStarted: false });
    const prefs = phone.state.prefs!;
    await phone.command({ name: "setPrefs", baseRev: prefs.rev, values: { ...prefs.values, autoAccept: { ...prefs.values.autoAccept, mode: "instant" } } });
    await loadGame();
    await inReadyCheck();
    await eventually(() => expo.sent.length === 1);
    expect(expo.sent[0]!.body).toBe("Auto-accepting on your PC.");
    expect(expo.sent[0]!.categoryId).toBeUndefined();
  });

  test("the token is saved with the phone, moves with a re-pair, and goes when Expo rejects it", async () => {
    await start();
    const { phone: first } = await h.pairedPhone("first");
    await first.command({ name: "setPush", token: TOKEN, ...both });
    const { phone: again, creds } = await h.pairedPhone("again");
    await again.command({ name: "setPush", token: TOKEN, ...both });
    expect(h.agent.devices.pushTargets()).toEqual([{ deviceId: creds.deviceId, token: TOKEN, ...both }]);
    expect(await readFile(join(h.dir, "config", "devices.json"), "utf8")).toContain(TOKEN);
    expect(JSON.stringify(h.agent.devices.list())).not.toContain(TOKEN);
    expect(JSON.stringify(h.agent.logs.tail(500))).not.toContain(TOKEN);
    expo.reply.error = "DeviceNotRegistered";
    await loadGame();
    await eventually(() => h.agent.devices.pushTargets().length === 0);
  });

  test("the app registers after connecting, follows the toggles and unregisters a removed PC", async () => {
    await start();
    let book: PairingBook = { active: null, items: [] };
    const session = new Session({ store: { load: async () => book, save: async (b) => void (book = b) }, deviceName: "app" });
    let wanted: PushWanted = both;
    let changed = () => {};
    cleanup.push(() => session.stop());
    cleanup.push(keepPushRegistered(session, { token: async () => TOKEN, wanted: () => wanted, onWantedChange: (l) => ((changed = l), () => {}) }));
    await session.start();
    await session.pairWith(h.wsUrl, h.agent.openPairing().payload.secret);
    await eventually(() => h.agent.devices.pushTargets().length === 1);
    wanted = { matchFound: false, gameStarted: true };
    changed();
    await eventually(() => h.agent.devices.pushTargets()[0]?.matchFound === false);
    await session.remove(session.getSnapshot().activeId!);
    await eventually(() => h.agent.devices.pushTargets().length === 0);
  });

  test("Accept on a push works while the app is still starting", async () => {
    await start();
    const { creds } = await h.pairedPhone();
    await inReadyCheck();
    const book: PairingBook = { active: creds.deviceId, items: [{ ...creds, url: h.wsUrl }] };
    const session = new Session({ store: { load: async () => book, save: async () => {} }, deviceName: "app" });
    cleanup.push(() => session.stop());
    const accepting = acceptFromPush(session, creds.deviceId, 3000);
    await session.start();
    expect(await accepting).toBe(true);
    await untilState(h.agent.store, (s) => s.readyCheck?.playerResponse === "accepted");
  });
});
