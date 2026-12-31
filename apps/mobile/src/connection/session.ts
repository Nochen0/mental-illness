import {
  PhoneClient,
  pairPhone,
  type AgentState,
  type Command,
  type CommandData,
  type ClientTiming,
  type CommandErrorCode,
  type Credentials,
  initialState,
  PROTOCOL_VERSION,
  type SocketFactory,
} from "@mental-illness/protocol";

export type StoredPairing = Credentials & { url: string };

// Every PC this phone is paired with. `active` is the one the session connects to.
export type PairingBook = { active: string | null; items: StoredPairing[] };

export type CredentialStore = {
  load(): Promise<PairingBook>;
  save(book: PairingBook): Promise<void>;
};

export type PcEntry = { id: string; url: string; name: string | null };

export type Status =
  | { kind: "starting" }
  | { kind: "unpaired"; pairError?: "rejected" | "unreachable" }
  | { kind: "pairing" }
  | { kind: "connecting" }
  | { kind: "connected" }
  // The PC is not answering; the session keeps retrying by itself.
  | { kind: "offline" }
  // The agent said no: re-pair (badCredentials) or update whichever side is older (badVersion).
  | { kind: "rejected"; reason: "badCredentials" }
  | { kind: "rejected"; reason: "badVersion"; outdated: "app" | "agent" };

export type SessionSnapshot = { status: Status; state: AgentState; url: string | null; pcs: readonly PcEntry[]; activeId: string | null;
  // phone clock time the current queue began, null when not queueing
  queueStartedAt: number | null;
};

export type CommandOutcome =
  | { ok: true; data?: CommandData }
  | { ok: false; error: CommandErrorCode | "notConnected"; data?: CommandData };

const CONNECTED: Status = { kind: "connected" };

export type SessionOptions = {
  store: CredentialStore;
  deviceName: string;
  socketFactory?: SocketFactory;
  pair?: typeof pairPhone;
  backoffMs?: readonly number[];
  timing?: ClientTiming;
};

export class Session {
  private snapshot: SessionSnapshot = { status: { kind: "starting" }, state: initialState, url: null, pcs: [], activeId: null, queueStartedAt: null };
  private readonly listeners = new Set<() => void>();
  private book: PairingBook = { active: null, items: [] };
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
    this.book = await this.options.store.load().catch(() => ({ active: null, items: [] }));
    if (!this.activePairing() && this.book.items[0]) this.book = { ...this.book, active: this.book.items[0].deviceId };
    this.publish();
    if (!this.activePairing()) return this.set({ status: { kind: "unpaired" } });
    this.connect();
  }

  // Pairs with another PC (or re-pairs one it already knows, matched by address) and switches to it.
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
    const items = this.book.items.filter((p) => p.url !== url);
    this.book = { active: creds.deviceId, items: [...items, { ...creds, url }] };
    await this.options.store.save(this.book);
    this.activate();
    return true;
  }

  // Makes another paired PC the active one.
  async switchTo(id: string): Promise<void> {
    if (id === this.book.active || !this.book.items.some((p) => p.deviceId === id)) return;
    this.book = { ...this.book, active: id };
    await this.options.store.save(this.book);
    this.activate();
  }

  // Forgets a PC. Removing the active one moves to the next PC, or to the pairing screen when none is left
  // (or always, with `reconnect: false`, for re-pairing the same PC).
  async remove(id: string, { reconnect = true }: { reconnect?: boolean } = {}): Promise<void> {
    if (!this.book.items.some((p) => p.deviceId === id)) return;
    const wasActive = id === this.book.active;
    const items = this.book.items.filter((p) => p.deviceId !== id);
    const next = wasActive && reconnect ? (items[0]?.deviceId ?? null) : wasActive ? null : this.book.active;
    this.book = { active: next, items };
    // only the connected PC can be told; one that is offline keeps pushing
    if (wasActive) void this.command({ name: "setPush", token: null, matchFound: false, gameStarted: false });
    await this.options.store.save(this.book);
    if (!wasActive) return this.publish();
    if (next) return this.activate();
    this.dropClient();
    this.publish();
    this.set({ status: { kind: "unpaired" }, state: initialState });
  }

  // Opens the pairing screen to add a PC; the current connection is dropped meanwhile.
  startAdding(): void {
    this.dropClient();
    this.set({ status: { kind: "unpaired" }, state: initialState });
  }

  // Leaves the pairing screen without adding anything and goes back to the active PC.
  cancelAdding(): void {
    if (this.snapshot.status.kind === "unpaired" && this.activePairing()) this.activate();
  }

  // Back to the plain pairing screen after a failed attempt.
  clearPairError(): void {
    if (this.snapshot.status.kind === "unpaired") this.set({ status: { kind: "unpaired" } });
  }

  // For when the app returns to the foreground: do not wait for the backoff timer.
  nudge(): void {
    if (this.snapshot.status.kind === "offline") this.connect();
    else this.client?.checkAlive();
  }

  stop(): void {
    this.stopped = true;
    this.dropClient();
  }

  async command(command: Command): Promise<CommandOutcome> {
    const client = this.client;
    if (!client || this.snapshot.status.kind !== "connected") return { ok: false, error: "notConnected" };
    if (command.name === "setPush" && !client.authResult?.push) return { ok: false, error: "invalid" };
    const reply = await client.command(command);
    if (reply.ok) return { ok: true, data: reply.data };
    return { ok: false, error: reply.error ?? "notConnected", data: reply.data };
  }

  private activePairing(): StoredPairing | null {
    return this.book.items.find((p) => p.deviceId === this.book.active) ?? null;
  }

  private activate(): void {
    this.failures = 0;
    this.publish();
    // set here because connect() keeps "offline", which belongs to the previous PC
    this.set({ status: { kind: "connecting" }, state: initialState, queueStartedAt: null });
    this.connect();
  }

  private publish(): void {
    const active = this.activePairing();
    this.set({ pcs: this.book.items.map((p) => ({ id: p.deviceId, url: p.url, name: p.hostName ?? null })), activeId: active?.deviceId ?? null, url: active?.url ?? null });
  }

  private connect(): void {
    const pairing = this.activePairing();
    if (!pairing || this.stopped) return;
    this.dropClient();
    const attempt = ++this.attempt;
    // a retry stays "offline", so the screen doesn't flip on every attempt
    if (this.snapshot.status.kind !== "offline") this.set({ status: { kind: "connecting" } });
    const { socketFactory } = this.options;
    const client = new PhoneClient(pairing.url, { deviceId: pairing.deviceId, token: pairing.token }, undefined, socketFactory, this.options.timing);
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
    if (client.unreadable) {
      this.client = null;
      return this.set({ status: { kind: "rejected", reason: "badVersion", outdated: "app" } });
    }
    const auth = client.authResult;
    if (auth && !auth.ok) {
      this.client = null;
      this.set({
        status:
          auth.reason === "badVersion"
            ? { kind: "rejected", reason: "badVersion", outdated: auth.protocol < PROTOCOL_VERSION ? "agent" : "app" }
            : { kind: "rejected", reason: "badCredentials" },
      });
      return;
    }
    if (client.closed) return this.goOffline();
    if (auth?.ok && client.seq >= 0) {
      this.failures = 0;
      const { state } = client;
      // kept through a ready check, so a declined match doesn't restart the clock
      const queueStartedAt =
        state.phase === "Matchmaking" || state.phase === "ReadyCheck"
          ? (this.snapshot.queueStartedAt ?? (state.phase === "Matchmaking" ? Date.now() - (state.queueSeconds ?? 0) * 1000 : null))
          : null;
      this.set({ status: CONNECTED, state, queueStartedAt });
    }
  }

  private goOffline(): void {
    if (this.stopped || this.timer) return;
    this.client = null;
    this.set({ status: { kind: "offline" }, queueStartedAt: null });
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
