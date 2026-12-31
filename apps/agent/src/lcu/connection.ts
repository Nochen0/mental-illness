import { isPostGame, type AgentState, type Invite, type Lobby, type Ranks } from "@mental-illness/protocol";
import type { Logger } from "../log";
import type { Platform } from "../platform/types";
import type { AgentStore } from "../state/store";
import { FRIENDS, INVITES, LcuApi, LOBBY } from "./api";
import { discoverCredentials, type Credentials } from "./credentials";
import { LcuHttp } from "./rest";
import { openLcuSocket, type LcuEvent, type SocketHooks } from "./socket";
import { translateFriendParty, translateInvites, translateLobby, translatePhase, translateRanks, translateReadyCheck, translateSession, translateSummoner, type FriendParty, type Summoner } from "./translate";
import { SwapClock } from "../champSelect/swapClock";

const URI_PHASE = "/lol-gameflow/v1/gameflow-phase";
const URI_READY_CHECK = "/lol-matchmaking/v1/ready-check";
// the client mirrors this session on /lol-lobby-team-builder/champ-select/v1/session; we only watch this one
const URI_CHAMP_SELECT = "/lol-champ-select/v1/session";

// how often to look for a client that is not running; also the wait after a dropped connection
export const DEFAULT_RETRY_MS = 15_000;

type Field = "phase" | "readyCheck" | "champSelect" | "lobby" | "invites";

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
  private syncing: { api: LcuApi; done: Promise<void> } | null = null;
  private rawLobby: unknown = null;
  private rawInvites: unknown = null;
  private readonly friendParties = new Map<string, FriendParty>();
  private readonly lookups = new Set<string>();
  private readonly summoners = new Map<string, Summoner>();
  private readonly ranks = new Map<string, Ranks>();
  // members whose ranks need no lookup; the others keep showing their old ones until it answers
  private readonly freshRanks = new Set<string>();
  private readonly rankLookups = new Set<string>();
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
      if (creds && !this.stopped) {
        logger.debug("found credentials", { source: creds.source, port: creds.port });
        await this.connect(creds);
        this.api = null;
        this.rawLobby = null;
        this.rawInvites = null;
        this.freshRanks.clear();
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
          onEvent: (event) => this.onEvent(api, event),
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

  // one read at a time: a second one would clear `touched` and let the first apply stale results
  private sync(api: LcuApi): Promise<void> {
    if (this.syncing?.api !== api) {
      const done: Promise<void> = this.readAll(api).finally(() => {
        if (this.syncing?.done === done) this.syncing = null;
      });
      this.syncing = { api, done };
    }
    return this.syncing.done;
  }

  private async readAll(api: LcuApi): Promise<void> {
    this.touched.clear();
    const [phase, readyCheck, session, lobby, invites] = await Promise.all([
      api.getPhase(),
      api.getReadyCheck(),
      api.getChampSelectSession(),
      api.getLobby(),
      api.getInvites(),
    ]);
    const patch: Partial<AgentState> = {};
    const translatedPhase = translatePhase(phase);
    if (translatedPhase && !this.touched.has("phase")) patch.phase = translatedPhase;
    if (!this.touched.has("readyCheck")) patch.readyCheck = translateReadyCheck(readyCheck);
    if (!this.touched.has("lobby")) patch.lobby = this.readLobby(api, lobby);
    if (!this.touched.has("invites")) patch.invites = this.takeInvites(api, invites);
    if (!this.touched.has("champSelect")) {
      const translated = session === null ? null : translateSession(session);
      patch.champSelect = this.swapClock.stamp(translated?.champSelect ?? null);
      patch.queueId = translated?.queueId ?? null;
    }
    this.opts.store.update(patch);
  }

  private onEvent(api: LcuApi, event: LcuEvent): void {
    const { store, logger } = this.opts;
    if (event.uri.startsWith(`${FRIENDS}/`)) {
      this.noteFriend(event.data);
      store.update({ invites: this.readInvites(api, this.rawInvites) });
      return;
    }
    switch (event.uri) {
      case URI_PHASE: {
        const phase = translatePhase(event.data);
        if (!phase) return;
        this.touched.add("phase");
        const gameOver = isPostGame(store.current.phase) && !isPostGame(phase);
        if (gameOver) this.freshRanks.clear();
        store.update(gameOver ? { phase, lobby: this.readLobby(api, this.rawLobby) } : { phase });
        return;
      }
      case URI_READY_CHECK: {
        this.touched.add("readyCheck");
        store.update({ readyCheck: event.eventType === "Delete" ? null : translateReadyCheck(event.data) });
        return;
      }
      case LOBBY: {
        this.touched.add("lobby");
        store.update({ lobby: this.readLobby(api, event.eventType === "Delete" ? null : event.data) });
        return;
      }
      case INVITES: {
        this.touched.add("invites");
        store.update({ invites: this.takeInvites(api, event.eventType === "Delete" ? [] : event.data) });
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

  private readLobby(api: LcuApi, raw: unknown): Lobby | null {
    this.rawLobby = raw;
    const lobby = translateLobby(
      raw,
      (puuid) => this.nameOf(api, puuid),
      (puuid) => this.ranksOf(api, puuid),
      (puuid) => this.summonerOf(api, puuid)?.iconId ?? null,
    );
    const present = new Set(lobby?.members.map((m) => m.puuid));
    for (const puuid of this.freshRanks) if (!present.has(puuid)) this.freshRanks.delete(puuid);
    return lobby;
  }

  private readInvites(api: LcuApi, raw: unknown): Invite[] {
    this.rawInvites = raw;
    return translateInvites(
      raw,
      (puuid) => this.nameOf(api, puuid),
      (puuid) => this.friendParties.get(puuid) ?? null,
    );
  }

  private takeInvites(api: LcuApi, raw: unknown): Invite[] {
    const invites = this.readInvites(api, raw);
    if (invites.length > 0) void this.loadFriendParties(api);
    return invites;
  }

  private noteFriend(raw: unknown): void {
    const puuid = (raw as { puuid?: unknown } | null)?.puuid;
    if (typeof puuid !== "string") return;
    const party = translateFriendParty(raw);
    if (party) this.friendParties.set(puuid, party);
    else this.friendParties.delete(puuid);
  }

  private async loadFriendParties(api: LcuApi): Promise<void> {
    try {
      const friends = await api.getFriends();
      if (!Array.isArray(friends)) return;
      for (const friend of friends) this.noteFriend(friend);
      this.opts.store.update({ invites: this.readInvites(api, this.rawInvites) });
    } catch (err) {
      this.opts.logger.warn("friend list read failed", String(err));
    }
  }

  // the client leaves names empty in lobbies and invites; null until the lookup answers and both are read again
  private nameOf(api: LcuApi, puuid: string): string | null {
    return this.summonerOf(api, puuid)?.name ?? null;
  }

  private summonerOf(api: LcuApi, puuid: string): Summoner | null {
    const known = this.summoners.get(puuid);
    if (known) return known;
    if (puuid !== "" && !this.lookups.has(puuid)) void this.lookUpSummoner(api, puuid);
    return null;
  }

  private async lookUpSummoner(api: LcuApi, puuid: string): Promise<void> {
    this.lookups.add(puuid);
    try {
      const summoner = translateSummoner(await api.getSummoner(puuid));
      if (!summoner) return;
      this.summoners.set(puuid, summoner);
      this.opts.store.update({ lobby: this.readLobby(api, this.rawLobby), invites: this.readInvites(api, this.rawInvites) });
    } catch (err) {
      this.opts.logger.warn("summoner lookup failed", String(err));
    } finally {
      this.lookups.delete(puuid);
    }
  }

  private ranksOf(api: LcuApi, puuid: string): Ranks | null {
    if (puuid !== "" && !this.freshRanks.has(puuid) && !this.rankLookups.has(puuid)) void this.lookUpRanks(api, puuid);
    return this.ranks.get(puuid) ?? null;
  }

  private async lookUpRanks(api: LcuApi, puuid: string): Promise<void> {
    this.rankLookups.add(puuid);
    try {
      const ranks = translateRanks(await api.getRankedStats(puuid));
      // tried again when the lobby next changes
      if (!ranks) return;
      this.ranks.set(puuid, ranks);
      this.freshRanks.add(puuid);
      this.opts.store.update({ lobby: this.readLobby(api, this.rawLobby) });
    } catch (err) {
      this.opts.logger.warn("rank lookup failed", String(err));
    } finally {
      this.rankLookups.delete(puuid);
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
