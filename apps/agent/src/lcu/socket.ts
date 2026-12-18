import { z } from "zod";
import type { Credentials } from "./credentials";
import { LOOPBACK } from "./rest";

export type LcuEvent = { uri: string; eventType: string; data?: unknown };

export type SocketHooks = {
  onRawFrame?(raw: string): void;
  onUnparseable?(raw: string, reason: string): void;
};

export type SocketHandlers = {
  onOpen(): void;
  onEvent(event: LcuEvent): void;
  onClose(code: number): void;
};

const Frame = z.tuple([
  z.literal(8),
  z.literal("OnJsonApiEvent"),
  z.object({ uri: z.string(), eventType: z.string(), data: z.unknown() }),
]);

export function parseFrame(raw: string): { ok: true; event: LcuEvent } | { ok: false; reason: string } | { ok: "ignored" } {
  // the client sends an empty frame right after the socket opens
  if (raw.trim() === "") return { ok: "ignored" };
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, reason: "not json" };
  }
  const frame = Frame.safeParse(json);
  if (frame.success) return { ok: true, event: frame.data[2] };
  return Array.isArray(json) && json[0] !== 8 ? { ok: "ignored" } : { ok: false, reason: frame.error.message };
}

const CONNECT_TIMEOUT_MS = 5000;

// Bun's WebSocket takes headers and tls options that the DOM typings don't declare
type BunWebSocketCtor = new (url: string, init: { headers: Record<string, string>; tls: { rejectUnauthorized: false } }) => WebSocket;

export function openLcuSocket(creds: Credentials, handlers: SocketHandlers, hooks: SocketHooks = {}): { close(): void } {
  const ws = new (WebSocket as unknown as BunWebSocketCtor)(`wss://${LOOPBACK}:${creds.port}/`, {
    headers: { Authorization: "Basic " + Buffer.from(`riot:${creds.password}`).toString("base64") },
    tls: { rejectUnauthorized: false },
  });
  let opened = false;
  const connectTimer = setTimeout(() => {
    if (!opened) ws.close();
  }, CONNECT_TIMEOUT_MS);

  ws.onopen = () => {
    opened = true;
    clearTimeout(connectTimer);
    ws.send(JSON.stringify([5, "OnJsonApiEvent"]));
    handlers.onOpen();
  };
  ws.onmessage = (message) => {
    const raw = typeof message.data === "string" ? message.data : Buffer.from(message.data as ArrayBuffer).toString();
    hooks.onRawFrame?.(raw);
    const parsed = parseFrame(raw);
    if (parsed.ok === true) handlers.onEvent(parsed.event);
    else if (parsed.ok === false) hooks.onUnparseable?.(raw, parsed.reason);
  };
  ws.onclose = (event) => {
    clearTimeout(connectTimer);
    handlers.onClose(event.code);
  };
  ws.onerror = () => {};
  return { close: () => ws.close() };
}
