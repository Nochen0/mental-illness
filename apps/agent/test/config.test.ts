import { describe, expect, test } from "bun:test";
import { mkdtemp, readFile, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadOrCreateControlToken } from "../src/config/controlToken";
import { DeviceStore } from "../src/config/devices";
import { PrefsStore } from "../src/config/prefs";
import { resolveConfigDir } from "../src/config/paths";
import { loadSettings } from "../src/config/settings";
import { FailureLimiter } from "../src/limiter";
import { silentLogger } from "../src/log";
import { buildPairingInfo, lanAddresses, type Interfaces } from "../src/network";
import { PairingManager } from "../src/pairing";

const tmp = () => mkdtemp(join(tmpdir(), "mi-cfg-"));

describe("config paths", () => {
  test("windows, linux and override", () => {
    expect(resolveConfigDir({ APPDATA: "C:\\Users\\a\\AppData\\Roaming" }, "win32", "C:\\Users\\a")).toBe("C:\\Users\\a\\AppData\\Roaming\\lol-remote");
    expect(resolveConfigDir({}, "linux", "/home/a")).toBe("/home/a/.config/lol-remote");
    expect(resolveConfigDir({ XDG_CONFIG_HOME: "/x" }, "linux", "/home/a")).toBe("/x/lol-remote");
    expect(resolveConfigDir({ LOL_REMOTE_CONFIG_DIR: "/o" }, "linux", "/home/a")).toBe("/o");
  });
});

describe("settings", () => {
  test("defaults when missing, and when invalid", async () => {
    const dir = await tmp();
    expect((await loadSettings(dir, silentLogger)).phonePort).toBe(8765);
    await writeFile(join(dir, "config.json"), JSON.stringify({ phonePort: "nope" }));
    expect((await loadSettings(dir, silentLogger)).phonePort).toBe(8765);
    await writeFile(join(dir, "config.json"), "{ not json");
    expect((await loadSettings(dir, silentLogger)).controlPort).toBe(8766);
  });
  test("reads overrides", async () => {
    const dir = await tmp();
    await writeFile(join(dir, "config.json"), JSON.stringify({ phonePort: 9000, publicUrl: "ws://100.64.0.1:9000" }));
    const s = await loadSettings(dir, silentLogger);
    expect(s.phonePort).toBe(9000);
    expect(s.publicUrl).toBe("ws://100.64.0.1:9000");
  });
});

describe("device store", () => {
  test("stores only a hash, verifies, revokes, survives reopen", async () => {
    const path = join(await tmp(), "devices.json");
    const store = await DeviceStore.open(path, silentLogger);
    const { deviceId, token } = await store.add("phone");
    expect(await readFile(path, "utf8")).not.toContain(token);
    expect(store.verify(deviceId, token)).toBe(true);
    expect(store.verify(deviceId, token + "x")).toBe(false);
    expect(store.verify("other", token)).toBe(false);
    if (process.platform !== "win32") expect((await stat(path)).mode & 0o777).toBe(0o600);

    const reopened = await DeviceStore.open(path, silentLogger);
    expect(reopened.verify(deviceId, token)).toBe(true);
    const revoked: string[][] = [];
    reopened.onRevoked((ids) => revoked.push(ids));
    expect(await reopened.revoke(deviceId)).toBe(true);
    expect(await reopened.revoke(deviceId)).toBe(false);
    expect(reopened.verify(deviceId, token)).toBe(false);
    expect(revoked).toEqual([[deviceId]]);
  });
  test("revokeAll", async () => {
    const store = await DeviceStore.open(join(await tmp(), "d.json"), silentLogger);
    await store.add("a");
    await store.add("b");
    expect(await store.revokeAll()).toBe(2);
    expect(store.count).toBe(0);
  });
  test("a corrupt file trusts nobody", async () => {
    const path = join(await tmp(), "d.json");
    await writeFile(path, "garbage");
    const store = await DeviceStore.open(path, silentLogger);
    expect(store.count).toBe(0);
  });
});

describe("prefs store", () => {
  const instant = { autoAccept: { mode: "instant" as const, delaySeconds: 3, delayedAcknowledged: false } };
  test("defaults, compare-and-set, survives reopen", async () => {
    const path = join(await tmp(), "prefs.json");
    const store = await PrefsStore.open(path, silentLogger);
    expect(store.current).toMatchObject({ rev: 0, values: { autoAccept: { mode: "off" } } });
    expect(await store.set(0, instant)).toMatchObject({ ok: true, prefs: { rev: 1 } });
    expect(await store.set(0, instant)).toMatchObject({ ok: false, error: "staleRev", prefs: { rev: 1 } });
    expect((await PrefsStore.open(path, silentLogger)).current).toEqual(store.current);
  });
  test("refuses out-of-range and unacknowledged delayed values", async () => {
    const store = await PrefsStore.open(join(await tmp(), "prefs.json"), silentLogger);
    expect(await store.set(0, { autoAccept: { mode: "delayed", delaySeconds: 30, delayedAcknowledged: true } })).toMatchObject({ ok: false, error: "invalid" });
    expect(await store.set(0, { autoAccept: { mode: "delayed", delaySeconds: 3, delayedAcknowledged: false } })).toMatchObject({ ok: false, error: "invalid" });
    expect(store.current.rev).toBe(0);
  });
  test("a corrupt file means auto-accept is off", async () => {
    const path = join(await tmp(), "prefs.json");
    await writeFile(path, "garbage");
    expect((await PrefsStore.open(path, silentLogger)).current.values.autoAccept.mode).toBe("off");
  });
  test("reset goes back to defaults with a new rev", async () => {
    const store = await PrefsStore.open(join(await tmp(), "prefs.json"), silentLogger);
    await store.set(0, instant);
    await store.reset();
    expect(store.current).toMatchObject({ rev: 2, values: { autoAccept: { mode: "off" } } });
  });
});

describe("control token", () => {
  test("is created once and reused with 0600", async () => {
    const dir = await tmp();
    const a = await loadOrCreateControlToken(dir);
    expect(a.length).toBeGreaterThanOrEqual(32);
    expect(await loadOrCreateControlToken(dir)).toBe(a);
    if (process.platform !== "win32") expect((await stat(join(dir, "control-token"))).mode & 0o777).toBe(0o600);
  });
});

describe("pairing window", () => {
  test("works once", () => {
    const p = new PairingManager();
    const { secret } = p.open();
    expect(p.attempt(secret)).toBe(true);
    expect(p.attempt(secret)).toBe(false);
    expect(p.status.open).toBe(false);
  });
  test("expires", () => {
    let now = 1000;
    const p = new PairingManager(() => now, 300_000);
    const { secret } = p.open();
    now += 300_001;
    expect(p.attempt(secret)).toBe(false);
  });
  test("five wrong guesses close it", () => {
    const p = new PairingManager();
    const { secret } = p.open();
    for (let i = 0; i < 5; i++) expect(p.attempt("wrong")).toBe(false);
    expect(p.attempt(secret)).toBe(false);
  });
  test("closed by default", () => {
    expect(new PairingManager().attempt("x")).toBe(false);
  });
});

describe("failure limiter", () => {
  test("blocks after the limit and recovers after the window", () => {
    let now = 0;
    const l = new FailureLimiter(3, 1000, () => now);
    for (let i = 0; i < 3; i++) l.fail("a");
    expect(l.blocked("a")).toBe(true);
    expect(l.blocked("b")).toBe(false);
    now = 1001;
    expect(l.blocked("a")).toBe(false);
  });
});

describe("network", () => {
  const nic = (address: string, internal = false) => ({ address, family: "IPv4" as const, internal, netmask: "", mac: "", cidr: null });
  const ifaces: Interfaces = {
    lo: [nic("127.0.0.1", true)],
    ts: [nic("100.100.1.1")],
    docker: [nic("172.17.0.1")],
    wifi: [nic("192.168.1.20"), nic("169.254.3.3")],
  };
  test("ranks home networks first and skips loopback/link-local", () => {
    expect(lanAddresses(ifaces)).toEqual(["192.168.1.20", "172.17.0.1", "100.100.1.1"]);
  });
  test("publicUrl overrides; payload is in the QR", () => {
    const info = buildPairingInfo({ secret: "s", port: 8765, interfaces: ifaces });
    expect(info.url).toBe("ws://192.168.1.20:8765");
    expect(info.qrSvg).toContain("<svg");
    expect(info.qrAscii.length).toBeGreaterThan(100);
    expect(buildPairingInfo({ secret: "s", port: 1, publicUrl: "ws://x:1", interfaces: ifaces }).payload.url).toBe("ws://x:1");
  });
});
