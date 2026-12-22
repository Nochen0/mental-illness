import { createHash, timingSafeEqual } from "node:crypto";
import { networkInterfaces } from "node:os";
import type { DeviceStore } from "./config/devices";
import type { Settings } from "./config/settings";
import type { Logger } from "./log";
import { buildPairingInfo, lanAddresses } from "./network";
import type { PairingManager } from "./pairing";
import type { RingLogger } from "./ringLogger";
import type { AgentStore } from "./state/store";

export type ControlApiOptions = {
  port: number;
  token: string;
  settings: Settings;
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
    const info = buildPairingInfo({ secret, port: opts.phonePort(), publicUrl: settings.publicUrl, interfaces: networkInterfaces() });
    return { expiresAt, ...info };
  };

  function route(req: Request): Response | Promise<Response> {
    const url = new URL(req.url);
    const { pathname } = url;
    const method = req.method;
    if (method === "GET" && pathname === "/status") {
      const s = store.current;
      return json({
        lcu: s.lcu,
        phase: s.phase,
        phonePort: opts.phonePort(),
        addresses: lanAddresses(networkInterfaces()),
        pairing: pairing.status,
        deviceCount: devices.count,
        autoAccept: s.prefs?.values.autoAccept.mode ?? "off",
      });
    }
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
