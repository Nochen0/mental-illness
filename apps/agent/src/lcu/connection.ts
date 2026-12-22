import type { AgentState } from "@mental-illness/protocol";
import type { Logger } from "../log";
import type { Platform } from "../platform/types";
import type { AgentStore } from "../state/store";
import { LcuApi, LOBBY } from "./api";
import { discoverCredentials, type Credentials } from "./credentials";
import { LcuHttp } from "./rest";
import { openLcuSocket, type LcuEvent, type SocketHooks } from "./socket";
import { translateLobby, translatePhase, translateReadyCheck, translateSession } from "./translate";
import { SwapClock } from "../champSelect/swapClock";

const URI_PHASE = "/lol-gameflow/v1/gameflow-phase";
const URI_READY_CHECK = "/lol-matchmaking/v1/ready-check";
// the client mirrors this session on /lol-lobby-team-builder/champ-select/v1/session; we only watch this one
const URI_CHAMP_SELECT = "/lol-champ-select/v1/session";

// how often to look for a client that is not running; also the wait after a dropped connection
export const DEFAULT_RETRY_MS = 15_000;

type Field = "phase" | "readyCheck" | "champSelect" | "lobby";

export type ConnectionOptions = {
  platform: Platform;
  lockfilePath: string;
  store: AgentStore;
  logger: Logger;
  retryMs?: number;
  hooks?: SocketHooks;
};

export class LcuConnection {
  // set only while connected and synced; commands use it
  api: LcuApi | null = null;

  private stopped = false;
  private loop: Promise<void> | null = null;
  private socket: { close(): void } | null = null;
  private wake: (() => void) | null = null;
  // fields an event updated while a GET was in flight: the event is newer, so the GET result is dropped
  private readonly touched = new Set<Field>();
  private readonly swapClock = new SwapClock();
  private readonly retryMs: number;

  constructor(private readonly opts: ConnectionOptions) {
    this.retryMs = opts.retryMs ?? DEFAULT_RETRY_MS;
  }

  start(): void {
    this.loop ??= this.run();
  }

  async stop(): Promise<void> {
    this.stopped = true;
    this.socket?.close();
    this.wake?.();
    await this.loop;
  }

  // drop the current connection so the loop re-reads credentials (e.g. after a 401 on a command)
  invalidate(): void {
    this.socket?.close();
  }

  // re-GET everything, e.g. when a phone connects
  async resync(): Promise<void> {
    if (this.api) await this.sync(this.api);
  }

  private async run(): Promise<void> {
    const { platform, lockfilePath, store, logger } = this.opts;
    while (!this.stopped) {
      let creds: Credentials | null = null;
      try {
        creds = await discoverCredentials(platform, lockfilePath);
      } catch (err) {
        logger.warn("credential discovery failed", String(err));
      }
      if (creds) {
        logger.debug("found credentials", { source: creds.source, port: creds.port });
        await this.connect(creds);
        this.api = null;
        store.reset();
      }
      if (!this.stopped) await this.pause();
    }
  }

  private connect(creds: Credentials): Promise<void> {
    return new Promise((resolve) => {
      const api = new LcuApi(new LcuHttp(creds));
      this.socket = openLcuSocket(
        creds,
        {
          onOpen: () => {
            this.sync(api).then(
              () => {
                this.api = api;
                this.opts.store.update({ lcu: "connected" });
              },
              (err) => {
                this.opts.logger.warn("initial sync failed, reconnecting", String(err));
                this.socket?.close();
              },
            );
          },
          onEvent: (event) => this.onEvent(event),
          onClose: (code) => {
            this.opts.logger.debug("socket closed", { code });
            this.socket = null;
            resolve();
          },
        },
        this.opts.hooks,
      );
    });
  }

  private async sync(api: LcuApi): Promise<void> {
    this.touched.clear();
    const [phase, readyCheck, session, lobby] = await Promise.all([
      api.getPhase(),
      api.getReadyCheck(),
      api.getChampSelectSession(),
      api.getLobby(),
    ]);
    const patch: Partial<AgentState> = {};
    const translatedPhase = translatePhase(phase);
    if (translatedPhase && !this.touched.has("phase")) patch.phase = translatedPhase;
    if (!this.touched.has("readyCheck")) patch.readyCheck = translateReadyCheck(readyCheck);
    if (!this.touched.has("lobby")) patch.lobby = translateLobby(lobby);
    if (!this.touched.has("champSelect")) {
      const translated = session === null ? null : translateSession(session);
      patch.champSelect = this.swapClock.stamp(translated?.champSelect ?? null);
      patch.queueId = translated?.queueId ?? null;
    }
    this.opts.store.update(patch);
  }

  private onEvent(event: LcuEvent): void {
    const { store, logger } = this.opts;
    switch (event.uri) {
      case URI_PHASE: {
        const phase = translatePhase(event.data);
        if (!phase) return;
        this.touched.add("phase");
        store.update({ phase });
        return;
      }
      case URI_READY_CHECK: {
        this.touched.add("readyCheck");
        store.update({ readyCheck: event.eventType === "Delete" ? null : translateReadyCheck(event.data) });
        return;
      }
      case LOBBY: {
        this.touched.add("lobby");
        store.update({ lobby: event.eventType === "Delete" ? null : translateLobby(event.data) });
        return;
      }
      case URI_CHAMP_SELECT: {
        this.touched.add("champSelect");
        if (event.eventType === "Delete") {
          this.swapClock.stamp(null);
          store.update({ champSelect: null, queueId: null });
          return;
        }
        const translated = translateSession(event.data);
        if (!translated) {
          logger.warn("unparseable champ select session, ignoring");
          return;
        }
        store.update({ champSelect: this.swapClock.stamp(translated.champSelect), queueId: translated.queueId });
        return;
      }
    }
  }

  private pause(): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, this.retryMs);
      this.wake = () => {
        clearTimeout(timer);
        resolve();
      };
    });
  }
}
