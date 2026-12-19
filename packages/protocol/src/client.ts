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
  readonly messages: ServerMessage[] = [];
  private ws!: SocketLike;
  private nextId = 1;
  private readonly pending = new Map<string, (reply: CommandReply) => void>();
  private readonly watchers = new Set<() => void>();
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly url: string,
    private readonly creds: Credentials,
    private readonly protocol = PROTOCOL_VERSION,
    private readonly socketFactory: SocketFactory = defaultSocket,
  ) {}

  connect(sendAuth = true): Promise<void> {
    this.ws = this.socketFactory(this.url);
    this.ws.onmessage = (e) => this.onMessage(String(e.data));
    this.ws.onclose = (e) => {
      this.closed = { code: e.code };
      for (const resolve of this.pending.values()) resolve({ type: "commandResult", id: "", ok: false, error: "lcuUnavailable" });
      this.pending.clear();
      this.notify();
    };
    return new Promise((resolve, reject) => {
      this.ws.onopen = () => {
        if (sendAuth) this.sendRaw({ type: "auth", protocol: this.protocol, ...this.creds });
        resolve();
      };
      this.ws.onerror = () => reject(new Error("socket error"));
    });
  }

  sendRaw(message: unknown): void {
    this.ws.send(JSON.stringify(message));
  }

  close(): void {
    this.ws.close();
  }

  command(command: Command): Promise<CommandReply> {
    const id = String(this.nextId++);
    return new Promise((resolve) => {
      this.pending.set(id, (reply) => {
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

  private onMessage(text: string): void {
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error("server sent invalid json");
    }
    const parsed = ServerMessage.safeParse(json);
    if (!parsed.success) throw new Error(`server sent an invalid message: ${text}`);
    const message = parsed.data;
    this.messages.push(message);
    if (message.type === "authResult") this.authResult = message;
    else if (message.type === "state") {
      this.state = message.state;
      this.seq = message.seq;
    } else if (message.type === "event") {
      if (message.seq !== this.seq + 1) {
        this.resyncs += 1;
        this.sendRaw({ type: "resync" });
      } else {
        this.state = applyEvent(this.state, message.event);
        this.seq = message.seq;
      }
    } else this.pending.get(message.id)?.(message);
    this.notify();
  }

  private notify(): void {
    for (const watcher of [...this.watchers]) watcher();
    for (const listener of [...this.listeners]) listener();
  }
}
