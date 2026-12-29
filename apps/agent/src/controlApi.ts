import { PROTOCOL_VERSION } from "@mental-illness/protocol";
import { createHash, timingSafeEqual } from "node:crypto";
import { networkInterfaces } from "node:os";
import type { DeviceStore } from "./config/devices";
import type { PrefsStore } from "./config/prefs";
import { savePairingUrl, type Settings } from "./config/settings";
import type { Logger } from "./log";
import { buildPairingInfo, lanAddresses, pairingAddresses } from "./network";
import type { PairingManager } from "./pairing";
import type { RingLogger } from "./ringLogger";
import type { AgentStore } from "./state/store";

export type ControlApiOptions = {
  port: number;
  token: string;
  settings: Settings;
  configDir: string;
  prefs: PrefsStore;
  phonePort: () => number;
  store: AgentStore;
  devices: DeviceStore;
  pairing: PairingManager;
  logs: RingLogger;
  logger: Logger;
};

const digest = (value: string) => createHash("sha256").update(value).digest();

// Local-only API for the desktop app / CLI. Three layers against a web page poking at 127.0.0.1:
// a bearer token from a user-only file, a Host check (DNS rebinding), and an Origin allow-list.
export function startControlApi(opts: ControlApiOptions) {
  const { store, devices, pairing, settings } = opts;
  const expectedToken = digest(opts.token);
  let port = opts.port;

  const allowedHosts = () => new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
  const json = (body: unknown, status = 200) => Response.json(body, { status });

  const pairingBody = () => {
    const { secret, expiresAt } = pairing.open();
    const info = buildPairingInfo({ secret, port: opts.phonePort(), publicUrl: settings.publicUrl, pairingUrl: settings.pairingUrl, interfaces: networkInterfaces() });
    return { expiresAt, ...info };
  };

  const readBody = async (req: Request): Promise<Record<string, unknown>> => {
    const body: unknown = await req.json().catch(() => null);
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  };

  async function setAddress(req: Request): Promise<Response> {
    const { url } = await readBody(req);
    const known = pairingAddresses({ port: opts.phonePort(), publicUrl: settings.publicUrl, interfaces: networkInterfaces() });
    if (!known.some((a) => a.url === url)) return json({ error: "unknown address" }, 400);
    // picking the default clears the choice, so it keeps following the PC's address
    const picked = url === known[0]?.url ? undefined : (url as string);
    try {
      await savePairingUrl(opts.configDir, picked);
    } catch (err) {
      opts.logger.warn("could not save config.json", String(err));
      return json({ error: "config.json could not be updated" }, 500);
    }
    settings.pairingUrl = picked;
    return json({ ok: true });
  }

  async function setPrefs(req: Request): Promise<Response> {
    const { baseRev, values } = await readBody(req);
    const result = await opts.prefs.set(Number(baseRev), values);
    return json(result, result.ok ? 200 : result.error === "staleRev" ? 409 : 400);
  }

  function route(req: Request): Response | Promise<Response> {
    const url = new URL(req.url);
    const { pathname } = url;
    const method = req.method;
    if (method === "GET" && pathname === "/status") {
      const s = store.current;
      return json({
        protocol: PROTOCOL_VERSION,
        lcu: s.lcu,
        phase: s.phase,
        phonePort: opts.phonePort(),
        addresses: lanAddresses(networkInterfaces()),
        pairing: pairing.status,
        deviceCount: devices.count,
        autoAccept: s.prefs?.values.autoAccept.mode ?? "off",
        prefs: opts.prefs.current,
      });
    }
    if (method === "PUT" && pathname === "/address") return setAddress(req);
    if (method === "PUT" && pathname === "/prefs") return setPrefs(req);
    if (method === "POST" && pathname === "/pairing") return json(pairingBody());
    if (method === "DELETE" && pathname === "/pairing") {
      pairing.close();
      return json({ ok: true });
    }
    if (method === "GET" && pathname === "/devices") return json({ devices: devices.list() });
    const device = pathname.match(/^\/devices\/([^/]+)$/);
    if (method === "DELETE" && device) {
      return devices.revoke(decodeURIComponent(device[1] ?? "")).then((found) => json({ ok: found }, found ? 200 : 404));
    }
    if (method === "POST" && pathname === "/reset") {
      pairing.close();
      return devices.revokeAll().then((revoked) => json({ revoked }));
    }
    if (method === "GET" && pathname === "/logs") {
      const tail = Number(url.searchParams.get("tail") ?? 100);
      return json({ entries: opts.logs.tail(Number.isFinite(tail) ? tail : 100) });
    }
    return json({ error: "not found" }, 404);
  }

  const server = Bun.serve({
    port: opts.port,
    hostname: "127.0.0.1",
    fetch(req) {
      if (!allowedHosts().has(req.headers.get("host") ?? "")) return json({ error: "bad host" }, 403);
      const origin = req.headers.get("origin");
      if (origin !== null && !settings.controlAllowedOrigins.includes(origin)) return json({ error: "origin not allowed" }, 403);
      const header = req.headers.get("authorization") ?? "";
      const given = header.startsWith("Bearer ") ? header.slice(7) : "";
      if (!timingSafeEqual(digest(given), expectedToken)) return json({ error: "unauthorized" }, 401);
      return route(req);
    },
  });
  port = server.port as number;

  return { port, stop: () => server.stop(true) };
}
