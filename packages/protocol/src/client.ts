import { applyEvent, initialState } from "./reduce";
import type { AgentState } from "./state";
import { ServerMessage, pairUrl, type Command, type PairResponse } from "./messages";
import { PROTOCOL_VERSION } from "./state";

export type Credentials = { deviceId: string; token: string; hostName?: string };

export type CommandReply = Extract<ServerMessage, { type: "commandResult" }>;
export type AuthReply = Extract<ServerMessage, { type: "authResult" }>;

// The slice of WebSocket the client needs, so it runs on Bun, React Native and browsers.
export type SocketLike = {
  onopen: ((event: unknown) => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: ((event: { code: number }) => void) | null;
  onerror: ((event: unknown) => void) | null;
  send(data: string): void;
  close(): void;
};
export type SocketFactory = (url: string) => SocketLike;

// idle: silence before a ping; reply: silence after it before the connection counts as dead
export type ClientTiming = { idleMs: number; replyMs: number; commandMs: number };
export const CLIENT_TIMING: ClientTiming = { idleMs: 30_000, replyMs: 10_000, commandMs: 15_000 };

const defaultSocket: SocketFactory = (url) => new WebSocket(url) as unknown as SocketLike;

export async function pairPhone(wsUrl: string, secret: string, deviceName = "test phone"): Promise<Credentials | null> {
  const res = await fetch(pairUrl(wsUrl), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ secret, deviceName }),
  });
  if (!res.ok) return null;
  const body = (await res.json()) as PairResponse;
  return { deviceId: body.deviceId, token: body.token, ...(body.hostName ? { hostName: body.hostName } : {}) };
}

// One connection to the agent: authenticates, keeps a copy of the state by applying events, resyncs on a
// sequence gap. A closed client is finished; reconnecting means making a new one.
export class PhoneClient {
  state: AgentState = initialState;
  seq = -1;
  resyncs = 0;
  authResult: AuthReply | null = null;
  closed: { code: number } | null = null;
  // the agent sent something this build can't parse, so one of the two is out of date
  unreadable = false;
  // every parsed message; none are kept here, a connection lives for hours
  onServerMessage: ((message: ServerMessage) => void) | null = null;
  private ws!: SocketLike;
  private nextId = 1;
  private heartbeat: ReturnType<typeof setTimeout> | null = null;
  private readonly pending = new Map<string, (reply: CommandReply) => void>();
  private readonly watchers = new Set<() => void>();
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly url: string,
    private readonly creds: Credentials,
    private readonly protocol = PROTOCOL_VERSION,
    private readonly socketFactory: SocketFactory = defaultSocket,
    private readonly timing: ClientTiming = CLIENT_TIMING,
  ) {}

  connect(sendAuth = true): Promise<void> {
    this.ws = this.socketFactory(this.url);
    this.ws.onmessage = (e) => this.onMessage(String(e.data));
    this.ws.onclose = (e) => this.end(e.code);
    return new Promise((resolve, reject) => {
      this.ws.onopen = () => {
        if (sendAuth) this.sendRaw({ type: "auth", protocol: this.protocol, batch: true, ...this.creds });
        resolve();
      };
      this.ws.onerror = () => reject(new Error("socket error"));
    });
  }

  sendRaw(message: unknown): void {
    this.ws.send(JSON.stringify(message));
  }

  close(): void {
    this.stopHeartbeat();
    this.ws.close();
  }

  // pings now instead of waiting out the idle time, e.g. when the app returns to the foreground
  checkAlive(): void {
    if (this.closed || !this.authResult?.heartbeat) return;
    this.stopHeartbeat();
    this.sendRaw({ type: "ping" });
    // a dead link can take long to report its own close, so it isn't waited for
    this.heartbeat = setTimeout(() => this.drop(4000), this.timing.replyMs);
  }

  command(command: Command): Promise<CommandReply> {
    const id = String(this.nextId++);
    return new Promise((resolve) => {
      // no error code: the PC never answered, and may still run the command later
      const timer = setTimeout(() => this.pending.get(id)?.({ type: "commandResult", id, ok: false }), this.timing.commandMs);
      this.pending.set(id, (reply) => {
        clearTimeout(timer);
        this.pending.delete(id);
        resolve(reply);
      });
      this.sendRaw({ type: "command", id, command });
    });
  }

  // Calls the listener after every change to state, auth result or connection. Returns an unsubscribe.
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  until(predicate: () => boolean, timeoutMs = 5000): Promise<void> {
    if (predicate()) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.watchers.delete(check);
        reject(new Error("phone: condition not reached in time"));
      }, timeoutMs);
      const check = () => {
        if (!predicate()) return;
        clearTimeout(timer);
        this.watchers.delete(check);
        resolve();
      };
      this.watchers.add(check);
    });
  }

  private stopHeartbeat(): void {
    if (this.heartbeat) clearTimeout(this.heartbeat);
    this.heartbeat = null;
  }

  private waitForSilence(): void {
    this.stopHeartbeat();
    if (this.authResult?.heartbeat) this.heartbeat = setTimeout(() => this.checkAlive(), this.timing.idleMs);
  }

  private drop(code: number): void {
    this.ws.onmessage = null;
    this.ws.onclose = null;
    this.ws.close();
    this.end(code);
  }

  private end(code: number): void {
    this.stopHeartbeat();
    this.closed = { code };
    for (const resolve of [...this.pending.values()]) resolve({ type: "commandResult", id: "", ok: false, error: "lcuUnavailable" });
    this.pending.clear();
    this.notify();
  }

  private onMessage(text: string): void {
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    const parsed = ServerMessage.safeParse(json);
    if (!parsed.success) {
      this.unreadable = true;
      return this.drop(1003);
    }
    const message = parsed.data;
    this.onServerMessage?.(message);
    if (message.type === "authResult") this.authResult = message;
    this.waitForSilence();
    if (message.type === "pong") return;
    if (message.type === "state") {
      this.state = message.state;
      this.seq = message.seq;
    } else if (message.type === "event" || message.type === "events") {
      if (message.seq !== this.seq + 1) {
        this.resyncs += 1;
        this.sendRaw({ type: "resync" });
      } else {
        this.state = (message.type === "event" ? [message.event] : message.events).reduce(applyEvent, this.state);
        this.seq = message.seq;
      }
    } else if (message.type === "commandResult") this.pending.get(message.id)?.(message);
    this.notify();
  }

  private notify(): void {
    for (const watcher of [...this.watchers]) watcher();
    for (const listener of [...this.listeners]) listener();
  }
}
