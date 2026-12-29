import { PROTOCOL_VERSION } from "@mental-illness/protocol";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "bun:test";
import { pairPhone } from "../mock/phoneClient";
import { startAgentHarness } from "./agentHarness";

let h: Awaited<ReturnType<typeof startAgentHarness>>;
afterEach(async () => h.close());

describe("control API access", () => {
  test("requires the bearer token", async () => {
    h = await startAgentHarness();
    expect((await h.control("/status", { token: null })).status).toBe(401);
    expect((await h.control("/status", { token: "wrong" })).status).toBe(401);
    expect((await h.control("/status")).status).toBe(200);
  });
  test("rejects a foreign Host header (DNS rebinding)", async () => {
    h = await startAgentHarness();
    const res = await h.control("/status", { headers: { host: "evil.example:80" } });
    expect(res.status).toBe(403);
  });
  test("rejects browser origins unless allow-listed", async () => {
    h = await startAgentHarness({ settings: { controlAllowedOrigins: ["http://tauri.localhost"] } });
    expect((await h.control("/status", { headers: { origin: "https://evil.example" } })).status).toBe(403);
    expect((await h.control("/status", { headers: { origin: "http://tauri.localhost" } })).status).toBe(200);
  });
  test("unknown route", async () => {
    h = await startAgentHarness();
    expect((await h.control("/nope")).status).toBe(404);
  });
});

describe("control API actions", () => {
  test("status", async () => {
    h = await startAgentHarness();
    const body = (await (await h.control("/status")).json()) as { protocol: number; lcu: string; deviceCount: number; pairing: { open: boolean } };
    expect(body.protocol).toBe(PROTOCOL_VERSION);
    expect(body.lcu).toBe("connected");
    expect(body.deviceCount).toBe(0);
    expect(body.pairing.open).toBe(true); // first run: no devices yet
  });
  test("pairing window: open returns payload and QR, close shuts it", async () => {
    h = await startAgentHarness();
    const res = (await (await h.control("/pairing", { method: "POST" })).json()) as { payload: { secret: string; url: string; v: number }; qrSvg: string };
    expect(res.payload.v).toBe(1);
    expect(res.qrSvg).toContain("<svg");
    await h.control("/pairing", { method: "DELETE" });
    expect(await pairPhone(h.wsUrl, res.payload.secret)).toBeNull();
  });
  test("list, revoke one, reset all", async () => {
    h = await startAgentHarness();
    const a = await h.pairedPhone("a");
    await h.pairedPhone("b");
    const list = (await (await h.control("/devices")).json()) as { devices: { deviceId: string; name: string; tokenHash?: string }[] };
    expect(list.devices.map((d) => d.name).sort()).toEqual(["a", "b"]);
    expect(JSON.stringify(list)).not.toContain("tokenHash");

    expect((await h.control(`/devices/${a.creds.deviceId}`, { method: "DELETE" })).status).toBe(200);
    expect((await h.control(`/devices/${a.creds.deviceId}`, { method: "DELETE" })).status).toBe(404);
    await a.phone.until(() => a.phone.closed !== null);

    const reset = (await (await h.control("/reset", { method: "POST" })).json()) as { revoked: number };
    expect(reset.revoked).toBe(1);
    expect(h.agent.devices.count).toBe(0);
  });
  test("logs", async () => {
    h = await startAgentHarness();
    await h.pairedPhone();
    const body = (await (await h.control("/logs?tail=5")).json()) as { entries: { message: string }[] };
    expect(body.entries.length).toBeLessThanOrEqual(5);
    expect(JSON.stringify(body)).not.toContain(h.agent.controlToken);
  });
});

describe("control API settings", () => {
  const put = (path: string, body: unknown) => h.control(path, { method: "PUT", body: JSON.stringify(body) });

  test("prefs: writes on the current rev, refuses a stale one", async () => {
    h = await startAgentHarness();
    const values = { autoAccept: { mode: "instant", delaySeconds: 5, delayedAcknowledged: false } };
    expect((await put("/prefs", { baseRev: 0, values })).status).toBe(200);
    expect((await put("/prefs", { baseRev: 0, values })).status).toBe(409);
    const status = (await (await h.control("/status")).json()) as { prefs: { rev: number; values: typeof values } };
    expect(status.prefs).toEqual({ rev: 1, values });
  });

  test("address: only a listed one, saved without losing other config keys", async () => {
    h = await startAgentHarness({ settings: { publicUrl: "ws://tunnel.example:8765" } });
    const path = join(h.dir, "config", "config.json");
    await writeFile(path, JSON.stringify({ phonePort: 9000 }));
    const open = async () => (await (await h.control("/pairing", { method: "POST" })).json()) as { url: string; candidates: string[] };
    expect((await put("/address", { url: "ws://evil.example:1" })).status).toBe(400);
    const { candidates } = await open();
    const other = candidates[1];
    if (!other) return; // a machine with no LAN address has nothing to switch to
    expect((await put("/address", { url: other })).status).toBe(200);
    expect((await open()).url).toBe(other);
    expect(JSON.parse(await readFile(path, "utf8"))).toEqual({ phonePort: 9000, pairingUrl: other });
    await put("/address", { url: candidates[0] });
    expect(JSON.parse(await readFile(path, "utf8"))).toEqual({ phonePort: 9000 });
  });
});
