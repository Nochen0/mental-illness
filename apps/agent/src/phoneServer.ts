import { hostname } from "node:os";
import {
  encodeServerMessage,
  MIN_PROTOCOL_VERSION,
  PAIR_PATH,
  PairRequest,
  parseClientMessage,
  PROTOCOL_VERSION,
  V2_EVENTS,
  V3_EVENTS,
  V4_EVENTS,
  type PairResponse,
  type ServerMessage,
} from "@mental-illness/protocol";
import type { CommandHandler } from "./commands";
import type { DeviceStore } from "./config/devices";
import type { FailureLimiter } from "./limiter";
import type { Logger } from "./log";
import type { PairingManager } from "./pairing";
import type { AgentStore } from "./state/store";

export const DEFAULT_AUTH_TIMEOUT_MS = 2000;
const MAX_MESSAGE_BYTES = 16 * 1024;
const MAX_PAIR_BODY_BYTES = 4096;

type SocketData = {
  ip: string;
  deviceId: string | null;
  protocol: number;
  batch: boolean;
  seq: number;
  timer: ReturnType<typeof setTimeout> | null;
  unsubscribe: (() => void) | null;
};

export type PhoneServerOptions = {
  port: number;
  store: AgentStore;
  devices: DeviceStore;
  pairing: PairingManager;
  commands: CommandHandler;
  limiter: FailureLimiter;
  logger: Logger;
  resyncLcu: () => Promise<void>;
  authTimeoutMs?: number;
};

// Phones talk to this: POST /pair to get a token, then a WebSocket whose first message must be auth.
export function startPhoneServer(opts: PhoneServerOptions) {
  const { store, devices, pairing, commands, limiter, logger } = opts;
  const authTimeoutMs = opts.authTimeoutMs ?? DEFAULT_AUTH_TIMEOUT_MS;
  const sockets = new Set<Bun.ServerWebSocket<SocketData>>();

  const send = (ws: Bun.ServerWebSocket<SocketData>, message: ServerMessage): void => {
    // 0 means the message was dropped: the phone would miss an event, so it is cut off and reconnects with a fresh snapshot
    if (ws.send(encodeServerMessage(message)) === 0) ws.close(1013, "overloaded");
  };

  const clearAuthTimer = (ws: Bun.ServerWebSocket<SocketData>) => {
    if (ws.data.timer) clearTimeout(ws.data.timer);
    ws.data.timer = null;
  };

  const sendSnapshot = (ws: Bun.ServerWebSocket<SocketData>) =>
    send(ws, { type: "state", seq: ws.data.seq, state: store.snapshot() });

  async function authenticate(ws: Bun.ServerWebSocket<SocketData>, message: { protocol: number; deviceId: string; token: string; batch?: boolean }) {
    if (message.protocol < MIN_PROTOCOL_VERSION || message.protocol > PROTOCOL_VERSION) {
      send(ws, { type: "authResult", ok: false, reason: "badVersion", protocol: PROTOCOL_VERSION });
      ws.close(1008, "bad version");
      return;
    }
    if (limiter.blocked(ws.data.ip) || !devices.verify(message.deviceId, message.token)) {
      limiter.fail(ws.data.ip);
      send(ws, { type: "authResult", ok: false, reason: "badCredentials", protocol: PROTOCOL_VERSION });
      ws.close(1008, "unauthorized");
      return;
    }
    clearAuthTimer(ws);
    ws.data.deviceId = message.deviceId;
    ws.data.protocol = message.protocol;
    ws.data.batch = message.batch ?? false;
    send(ws, { type: "authResult", ok: true, protocol: PROTOCOL_VERSION, heartbeat: true, push: true });
    // the client may have changed while nobody watched: re-read it, then snapshot and subscribe in the same tick
    await opts.resyncLcu().catch(() => {});
    if (!sockets.has(ws)) return;
    ws.data.seq = 0;
    sendSnapshot(ws);
    ws.data.unsubscribe = store.subscribe((events) => {
      const { protocol } = ws.data;
      const known = events.filter(
        ({ name }) => !(protocol < 2 && V2_EVENTS.has(name)) && !(protocol < 3 && V3_EVENTS.has(name)) && !(protocol < 4 && V4_EVENTS.has(name)),
      );
      if (ws.data.batch) {
        if (known.length > 0) send(ws, { type: "events", seq: ++ws.data.seq, events: known });
        return;
      }
      for (const event of known) send(ws, { type: "event", seq: ++ws.data.seq, event });
    });
  }

  async function handlePair(req: Request, ip: string): Promise<Response> {
    if (limiter.blocked(ip)) return new Response("too many attempts", { status: 429 });
    const declared = Number(req.headers.get("content-length") ?? 0);
    if (declared > MAX_PAIR_BODY_BYTES) return new Response("too large", { status: 413 });
    let body: unknown;
    try {
      const text = await req.text();
      if (text.length > MAX_PAIR_BODY_BYTES) return new Response("too large", { status: 413 });
      body = JSON.parse(text);
    } catch {
      return new Response("bad request", { status: 400 });
    }
    const parsed = PairRequest.safeParse(body);
    if (!parsed.success) return new Response("bad request", { status: 400 });
    if (!pairing.attempt(parsed.data.secret)) {
      limiter.fail(ip);
      logger.warn("pairing attempt rejected", { ip });
      return new Response("pairing not available", { status: 403 });
    }
    const { deviceId, token } = await devices.add(parsed.data.deviceName);
    logger.info("device paired", { deviceId, name: parsed.data.deviceName });
    const response: PairResponse = { protocol: PROTOCOL_VERSION, deviceId, token, hostName: hostname().slice(0, 64) || undefined };
    return Response.json(response);
  }

  const server = Bun.serve<SocketData>({
    port: opts.port,
    hostname: "0.0.0.0",
    async fetch(req, srv) {
      const ip = srv.requestIP(req)?.address ?? "unknown";
      const url = new URL(req.url);
      if (req.method === "POST" && url.pathname === PAIR_PATH) return handlePair(req, ip);
      if (url.pathname === "/" && srv.upgrade(req, { data: { ip, deviceId: null, protocol: PROTOCOL_VERSION, batch: false, seq: 0, timer: null, unsubscribe: null } })) return;
      return new Response("not found", { status: 404 });
    },
    websocket: {
      maxPayloadLength: MAX_MESSAGE_BYTES,
      open(ws) {
        sockets.add(ws);
        ws.data.timer = setTimeout(() => {
          if (ws.data.deviceId !== null) return;
          send(ws, { type: "authResult", ok: false, reason: "timeout", protocol: PROTOCOL_VERSION });
          ws.close(1008, "auth timeout");
        }, authTimeoutMs);
      },
      async message(ws, raw) {
        const parsed = parseClientMessage(typeof raw === "string" ? raw : raw.toString());
        if (ws.data.deviceId === null) {
          if (!parsed.ok || parsed.message.type !== "auth") {
            limiter.fail(ws.data.ip);
            ws.close(1008, "auth required");
            return;
          }
          await authenticate(ws, parsed.message);
          return;
        }
        if (!parsed.ok) {
          // the phone is dropped for this, so say why: a command the agent's protocol version does not accept shows up here
          logger.warn("invalid message from phone, closing", { reason: parsed.error.slice(0, 300), raw: (typeof raw === "string" ? raw : raw.toString()).replace(/PushToken\[[^\]]*\]/g, "PushToken[redacted]").slice(0, 200) });
          ws.close(1003, "invalid message");
          return;
        }
        const message = parsed.message;
        if (message.type === "auth") return;
        if (message.type === "ping") {
          send(ws, { type: "pong" });
          return;
        }
        if (message.type === "resync") {
          if (ws.data.unsubscribe) sendSnapshot(ws);
          return;
        }
        if (message.command.name === "setPush") {
          const { token, matchFound, gameStarted } = message.command;
          const saved = await devices.setPush(ws.data.deviceId, token ? { token, matchFound, gameStarted } : null).then(() => true, (err) => {
            logger.warn("push settings not saved", { error: String(err) });
            return false;
          });
          if (saved) logger.info("push settings", { deviceId: ws.data.deviceId, registered: token !== null, matchFound, gameStarted });
          send(ws, { type: "commandResult", id: message.id, ok: saved, ...(saved ? {} : { error: "invalid" as const }) });
          return;
        }
        const result = await commands.run(message.command);
        send(ws, { type: "commandResult", id: message.id, ...result });
      },
      close(ws) {
        clearAuthTimer(ws);
        ws.data.unsubscribe?.();
        sockets.delete(ws);
      },
    },
  });

  const offRevoked = devices.onRevoked((ids) => {
    for (const ws of sockets) if (ws.data.deviceId && ids.includes(ws.data.deviceId)) ws.close(1008, "revoked");
  });

  return {
    port: server.port as number,
    connectionCount: () => sockets.size,
    stop() {
      offRevoked();
      for (const ws of sockets) ws.close(1001, "shutting down");
      server.stop(true);
    },
  };
}
