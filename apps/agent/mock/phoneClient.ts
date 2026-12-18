import {
  applyEvent,
  initialState,
  pairUrl,
  ServerMessage,
  PROTOCOL_VERSION,
  type AgentState,
  type Command,
  type PairResponse,
} from "@mental-illness/protocol";

export type Credentials = { deviceId: string; token: string };

export async function pairPhone(wsUrl: string, secret: string, deviceName = "test phone"): Promise<Credentials | null> {
  const res = await fetch(pairUrl(wsUrl), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ secret, deviceName }),
  });
  if (!res.ok) return null;
  const body = (await res.json()) as PairResponse;
  return { deviceId: body.deviceId, token: body.token };
}

export type CommandReply = Extract<ServerMessage, { type: "commandResult" }>;

// What the phone app will do: authenticate, keep a state copy by applying events, resync on a sequence gap.
export class PhoneClient {
  state: AgentState = initialState;
  seq = -1;
  resyncs = 0;
  authResult: Extract<ServerMessage, { type: "authResult" }> | null = null;
  closed: { code: number } | null = null;
  readonly messages: ServerMessage[] = [];
  private ws!: WebSocket;
  private nextId = 1;
  private readonly pending = new Map<string, (reply: CommandReply) => void>();
  private readonly watchers = new Set<() => void>();

  constructor(
    private readonly url: string,
    private readonly creds: Credentials,
    private readonly protocol = PROTOCOL_VERSION,
  ) {}

  connect(sendAuth = true): Promise<void> {
    this.ws = new WebSocket(this.url);
    this.ws.onmessage = (e) => this.onMessage(String(e.data));
    this.ws.onclose = (e) => {
      this.closed = { code: e.code };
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

  private onMessage(text: string): void {
    const parsed = ServerMessage.safeParse(JSON.parse(text));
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

  command(command: Command): Promise<CommandReply> {
    const id = String(this.nextId++);
    return new Promise((resolve) => {
      this.pending.set(id, resolve);
      this.sendRaw({ type: "command", id, command });
    });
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

  private notify(): void {
    for (const watcher of [...this.watchers]) watcher();
  }
}
