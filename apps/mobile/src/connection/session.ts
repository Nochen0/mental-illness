import {
  PhoneClient,
  pairPhone,
  type AgentState,
  type Command,
  type CommandData,
  type CommandErrorCode,
  type Credentials,
  initialState,
  type SocketFactory,
} from "@mental-illness/protocol";

export type StoredPairing = Credentials & { url: string };

export type CredentialStore = {
  load(): Promise<StoredPairing | null>;
  save(pairing: StoredPairing): Promise<void>;
  clear(): Promise<void>;
};

export type Status =
  | { kind: "starting" }
  | { kind: "unpaired"; pairError?: "rejected" | "unreachable" }
  | { kind: "pairing" }
  | { kind: "connecting" }
  | { kind: "connected" }
  // The PC is not answering; the session keeps retrying by itself.
  | { kind: "offline" }
  // The agent said no: re-pair (badCredentials) or update the app (badVersion).
  | { kind: "rejected"; reason: "badCredentials" | "badVersion" };

export type SessionSnapshot = { status: Status; state: AgentState; url: string | null };

export type CommandOutcome =
  | { ok: true; data?: CommandData }
  | { ok: false; error: CommandErrorCode | "notConnected" };

const CONNECTED: Status = { kind: "connected" };

export type SessionOptions = {
  store: CredentialStore;
  deviceName: string;
  socketFactory?: SocketFactory;
  pair?: typeof pairPhone;
  backoffMs?: readonly number[];
};

export class Session {
  private snapshot: SessionSnapshot = { status: { kind: "starting" }, state: initialState, url: null };
  private readonly listeners = new Set<() => void>();
  private pairing: StoredPairing | null = null;
  private client: PhoneClient | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private attempt = 0;
  private failures = 0;
  private stopped = false;
  private readonly backoff: readonly number[];

  constructor(private readonly options: SessionOptions) {
    this.backoff = options.backoffMs ?? [1000, 2000, 5000, 10_000];
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): SessionSnapshot => this.snapshot;

  async start(): Promise<void> {
    this.stopped = false;
    this.pairing = await this.options.store.load().catch(() => null);
    if (!this.pairing) return this.set({ status: { kind: "unpaired" } });
    this.set({ url: this.pairing.url });
    this.connect();
  }

  async pairWith(url: string, secret: string): Promise<boolean> {
    this.dropClient();
    this.set({ status: { kind: "pairing" } });
    const pair = this.options.pair ?? pairPhone;
    let creds: Credentials | null;
    try {
      creds = await pair(url, secret, this.options.deviceName);
    } catch {
      this.set({ status: { kind: "unpaired", pairError: "unreachable" } });
      return false;
    }
    if (!creds) {
      this.set({ status: { kind: "unpaired", pairError: "rejected" } });
      return false;
    }
    this.pairing = { ...creds, url };
    await this.options.store.save(this.pairing);
    this.set({ url });
    this.connect();
    return true;
  }

  async unpair(): Promise<void> {
    this.dropClient();
    this.pairing = null;
    await this.options.store.clear();
    this.set({ status: { kind: "unpaired" }, state: initialState, url: null });
  }

  // Back to the plain pairing screen after a failed attempt.
  clearPairError(): void {
    if (this.snapshot.status.kind === "unpaired") this.set({ status: { kind: "unpaired" } });
  }

  // For when the app returns to the foreground: do not wait for the backoff timer.
  nudge(): void {
    if (this.snapshot.status.kind === "offline") this.connect();
  }

  stop(): void {
    this.stopped = true;
    this.dropClient();
  }

  async command(command: Command): Promise<CommandOutcome> {
    const client = this.client;
    if (!client || this.snapshot.status.kind !== "connected") return { ok: false, error: "notConnected" };
    const reply = await client.command(command);
    if (reply.ok) return { ok: true, data: reply.data };
    return { ok: false, error: reply.error ?? "lcuError" };
  }

  private connect(): void {
    const pairing = this.pairing;
    if (!pairing || this.stopped) return;
    this.dropClient();
    const attempt = ++this.attempt;
    this.set({ status: { kind: "connecting" } });
    const { socketFactory } = this.options;
    const client = new PhoneClient(pairing.url, { deviceId: pairing.deviceId, token: pairing.token }, undefined, socketFactory);
    this.client = client;
    client.subscribe(() => {
      if (attempt !== this.attempt) return;
      this.onClientChange(client);
    });
    client.connect().catch(() => {
      if (attempt === this.attempt) this.goOffline();
    });
  }

  private onClientChange(client: PhoneClient): void {
    const auth = client.authResult;
    if (auth && !auth.ok) {
      this.client = null;
      this.set({ status: { kind: "rejected", reason: auth.reason === "badVersion" ? "badVersion" : "badCredentials" } });
      return;
    }
    if (client.closed) return this.goOffline();
    if (auth?.ok && client.seq >= 0) {
      this.failures = 0;
      this.set({ status: CONNECTED, state: client.state });
    }
  }

  private goOffline(): void {
    if (this.stopped || this.timer) return;
    this.client = null;
    this.set({ status: { kind: "offline" } });
    const delay = this.backoff[Math.min(this.failures, this.backoff.length - 1)] ?? 10_000;
    this.failures += 1;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.connect();
    }, delay);
  }

  private dropClient(): void {
    this.attempt += 1;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const client = this.client;
    this.client = null;
    try {
      client?.close();
    } catch {
      // Already closed.
    }
  }

  private set(patch: Partial<SessionSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of [...this.listeners]) listener();
  }
}
