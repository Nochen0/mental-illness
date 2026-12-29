import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Server, ServerWebSocket } from "bun";

// Mock League client. Shapes follow what a recorded ranked draft looked like; anything marked "assumed" was
// never seen from the real client (error bodies, page cap, rune write bodies) and is a guess.

export const CS_URI = "/lol-champ-select/v1/session";
export const TEAM_BUILDER_URI = "/lol-lobby-team-builder/champ-select/v1/session";
export const PHASE_URI = "/lol-gameflow/v1/gameflow-phase";
export const READY_URI = "/lol-matchmaking/v1/ready-check";
export const LOBBY_URI = "/lol-lobby/v2/lobby";
export const INVITES_URI = "/lol-lobby/v2/received-invitations";
const FRIENDS_URI = "/lol-chat/v1/friends";
const SUMMONER_URI = "/lol-summoner/v2/summoners/puuid/";
const RANKED_URI = "/lol-ranked/v1/ranked-stats/";

const TLS_DIR = join(import.meta.dir, "tls");
const WARD_ART = "/lol-game-data/assets/content/src/LeagueClient/WardSkinImages";
const WARDS = ["Default Ward", "Bat-o-lantern Ward", "Haunting Ward", "Deadfall Ward"].map((name, id) => ({ id, name, wardImagePath: `${WARD_ART}/wardHero_${id}.png` }));
const LOADOUT_ID = "mock-loadout";
const POSITIONS = ["utility", "top", "bottom", "middle", "jungle"];
const MAX_RUNE_PAGES = 3;

// internals are deliberately loose: the agent's zod schemas are what is under test
type Obj = Record<string, any>;

type SwapKind = "trade" | "pickOrder" | "position";
const SWAP_KINDS: SwapKind[] = ["trade", "pickOrder", "position"];
const SWAPS = {
  trade: { list: "trades", path: "champion-swaps" },
  pickOrder: { list: "pickOrderSwaps", path: "pick-order-swaps" },
  position: { list: "positionSwaps", path: "position-swaps" },
} as const;

export type MockOptions = { password?: string; localCell?: number; queueId?: number; ownedReady?: boolean };
export type WriteRecord = { method: string; path: string; body: unknown; status: number };

const json = (data: unknown, status = 200) => Response.json(data, { status });
const empty = () => new Response(null, { status: 204 });
const fail = (status: number, message: string) =>
  json({ errorCode: "RPC_ERROR", httpStatus: status, implementationDetails: {}, message }, status);

function buildSession(local: number, queueId: number): Obj {
  const act = (id: number, cell: number, type: string, over: Obj = {}): Obj => ({
    id,
    actorCellId: cell,
    type,
    championId: 0,
    completed: false,
    isInProgress: false,
    isAllyAction: cell >= 0 && cell < 5,
    pickTurn: 0,
    duration: 0,
    ...over,
  });
  const player = (cell: number): Obj => ({
    cellId: cell,
    championId: 0,
    championPickIntent: 0,
    assignedPosition: cell < 5 ? POSITIONS[cell] : "",
    spell1Id: 4,
    spell2Id: 14,
    selectedSkinId: 0,
    gameName: cell === local ? "Me" : "",
    tagLine: cell === local ? "EUW" : "",
    nameVisibilityType: cell === local ? "UNHIDDEN" : "HIDDEN",
    team: cell < 5 ? 1 : 2,
  });
  return {
    localPlayerCellId: local,
    queueId,
    isCustomGame: false,
    disallowBanningTeammateHoveredChampions: true,
    hasSimultaneousBans: true,
    hasSimultaneousPicks: false,
    allowDuplicatePicks: false,
    benchEnabled: false,
    counter: 0,
    bans: { myTeamBans: [], theirTeamBans: [], numBans: 0 },
    trades: [],
    pickOrderSwaps: [],
    positionSwaps: [],
    benchChampions: [],
    actions: [
      Array.from({ length: 10 }, (_, i) => act(i, i, "ban", { isInProgress: true })),
      [act(102, -1, "ten_bans_reveal")],
      [act(10, 0, "pick")],
      [act(11, 5, "pick"), act(12, 6, "pick")],
      [act(13, 1, "pick"), act(14, 2, "pick")],
      [act(15, 7, "pick"), act(16, 8, "pick")],
      [act(17, 3, "pick"), act(18, 4, "pick")],
      [act(19, 9, "pick")],
    ],
    myTeam: [0, 1, 2, 3, 4].map(player),
    theirTeam: [5, 6, 7, 8, 9].map(player),
    timer: { phase: "PLANNING", adjustedTimeLeftInPhase: 12000, totalTimeInPhase: 12000, isInfinite: false, internalNowInEpochMs: Date.now() },
  };
}

// shaped like the lobby recorded from a real client (fields the agent does not read are left out)
function buildLobby(queueId: number, config: Obj, memberCount: number): Obj {
  // distinct pairs, so a mock party can queue
  const roles = [["MIDDLE", "BOTTOM"], ["JUNGLE", "TOP"], ["TOP", "UTILITY"], ["UTILITY", "BOTTOM"], ["FILL", "UNSELECTED"]];
  const member = (i: number): Obj => ({
    puuid: `puuid-${i}`,
    summonerName: "",
    isLeader: i === 0,
    isSpectator: false,
    ready: true,
    firstPositionPreference: roles[i % roles.length]![0],
    secondPositionPreference: roles[i % roles.length]![1],
    allowedInviteOthers: true,
    allowedKickOthers: i === 0,
    allowedToggleInvite: i === 0,
  });
  const members = Array.from({ length: memberCount }, (_, i) => member(i));
  return {
    canStartActivity: true,
    gameConfig: { queueId, gameMode: "CLASSIC", mapId: 11, isCustom: false, maxLobbySize: 5, showPositionSelector: true, ...config },
    localMember: members[0],
    members,
    invitations: members.map((m) => ({ invitationId: "", invitationType: "invalid", toPuuid: m.puuid, toSummonerName: "", state: "Accepted", timestamp: "0" })),
  };
}

// per-mode lobby settings, from the recording (assumed where it had no lobby for the mode)
const MODE_CONFIG: Record<number, Obj> = {
  450: { gameMode: "ARAM", mapId: 12, showPositionSelector: false },
  1750: { gameMode: "CHERRY", mapId: 30, maxLobbySize: 18, showPositionSelector: false },
  2400: { gameMode: "KIWI", mapId: 12, showPositionSelector: false },
};

const initialPages = (): Obj[] =>
  [1001, 1002, 1003].map((id, i) => ({
    id,
    name: `Page ${i + 1}`,
    primaryStyleId: 8000,
    subStyleId: 8300,
    selectedPerkIds: [8005, 8009, 9103, 8014, 8345, 8304, 5005, 5008, 5001],
    current: i === 0,
    isActive: i === 0,
    isValid: true,
    isEditable: true,
    isDeletable: true,
  }));

// shaped like the recorded carousel: a base skin, an owned skin with one owned and one unowned chroma, and an unowned skin
function buildSkins(championId: number): Obj[] {
  const id = (n: number) => championId * 1000 + n;
  const skin = (n: number, name: string, unlocked: boolean, childSkins: Obj[] = []): Obj => ({ id: id(n), championId, name, unlocked, disabled: false, childSkins });
  const chroma = (n: number, name: string, color: string, unlocked: boolean): Obj => ({ id: id(n), name: `Owned Skin ${name}`, championId, parentSkinId: id(1), colors: [color, color], unlocked, disabled: false });
  return [
    skin(0, `Champion ${championId}`, true),
    skin(1, "Owned Skin", true, [chroma(2, "Amber", "#D8A100", true), chroma(3, "Brick", "#9A2D43", false)]),
    skin(4, "Unowned Skin", false),
  ];
}

// the account owns champions 1..120 out of a pool of 172: picks need ownership, bans do not
export const OWNED_COUNT = 120;
export const POOL_COUNT = 172;
const OWNED = Array.from({ length: OWNED_COUNT }, (_, i) => ({ id: i + 1, name: `Champion ${i + 1}`, freeToPlay: false, ownership: { owned: true } }));
// the real payload of all-grid-champions is unknown; this guesses an array of objects with an id
const POOL = Array.from({ length: POOL_COUNT }, (_, i) => ({ id: i + 1, name: `Champion ${i + 1}` }));

export class MockLcu {
  password: string;
  port = 0;
  phase = "None";
  readyCheck: Obj | null = null;
  session: Obj | null = null;
  lobby: Obj | null = null;
  invites: Obj[] = [];
  friends: Obj[] = [];
  // [tier, division] in solo/duo and flex, by puuid; anyone else is unranked, and null makes the lookup fail
  ranks: Record<string, { solo: [string, string]; flex: [string, string] } | null> = {
    "puuid-0": { solo: ["EMERALD", "II"], flex: ["PLATINUM", "I"] },
    "puuid-1": { solo: ["DIAMOND", "IV"], flex: ["EMERALD", "III"] },
    "puuid-2": { solo: ["GRANDMASTER", "I"], flex: ["MASTER", "I"] },
    "puuid-3": { solo: ["", "NA"], flex: ["SILVER", "III"] },
  };
  // queues the client reports as not available, and whether it answers the queue list at all
  disabledQueues = new Set<number>([430]);
  queuesReady = true;
  pages: Obj[] = initialPages();
  ownedReady: boolean;
  readonly writes: WriteRecord[] = [];
  readonly localCell: number;
  private readonly queueId: number;
  private nextPageId = 2000;
  private wardId = 0;
  private server: Server<undefined> | null = null;
  private readonly subscribers = new Set<ServerWebSocket<undefined>>();
  private readonly hiddenBans = new Map<number, number>();
  private waiters: Array<() => void> = [];

  constructor(opts: MockOptions = {}) {
    this.password = opts.password ?? "mock-password";
    this.localCell = opts.localCell ?? 2;
    this.queueId = opts.queueId ?? 420;
    this.ownedReady = opts.ownedReady ?? true;
  }

  async start(): Promise<void> {
    this.server = Bun.serve<undefined>({
      port: 0,
      hostname: "127.0.0.1",
      tls: { cert: Bun.file(join(TLS_DIR, "cert.pem")), key: Bun.file(join(TLS_DIR, "key.pem")) },
      fetch: (req, server) => this.handle(req, server),
      websocket: {
        message: (ws, message) => {
          try {
            const frame = JSON.parse(String(message));
            if (Array.isArray(frame) && frame[0] === 5 && frame[1] === "OnJsonApiEvent") this.subscribers.add(ws);
          } catch {
            // ignore junk
          }
        },
        close: (ws) => {
          this.subscribers.delete(ws);
        },
      },
    });
    this.port = this.server.port ?? 0;
  }

  stop(): void {
    this.server?.stop(true);
    this.server = null;
    this.subscribers.clear();
  }

  // a client restart: new port, new password, every socket dropped
  async restart(password: string): Promise<void> {
    this.stop();
    this.password = password;
    await this.start();
  }

  async writeLockfile(path: string): Promise<void> {
    await writeFile(path, `LeagueClient:${process.pid}:${this.port}:${this.password}:https`);
  }

  emit(uri: string, eventType: "Create" | "Update" | "Delete", data: unknown): void {
    const frame = JSON.stringify([8, "OnJsonApiEvent", { data, eventType, uri }]);
    for (const ws of this.subscribers) ws.send(frame);
  }

  waitFor(predicate: () => boolean, timeoutMs = 5000): Promise<boolean> {
    if (predicate()) return Promise.resolve(true);
    return new Promise((resolve) => {
      const check = () => {
        if (!predicate()) return;
        cleanup();
        resolve(true);
      };
      const timer = setTimeout(() => {
        cleanup();
        resolve(false);
      }, timeoutMs);
      const cleanup = () => {
        clearTimeout(timer);
        this.waiters = this.waiters.filter((w) => w !== check);
      };
      this.waiters.push(check);
    });
  }

  private notify(): void {
    for (const waiter of [...this.waiters]) waiter();
  }

  // the client publishes every session change on both URIs
  private emitSession(eventType: "Create" | "Update" | "Delete"): void {
    const session = this.session;
    if (!session) return;
    session.counter += 1;
    session.timer.internalNowInEpochMs = Date.now();
    for (const uri of [TEAM_BUILDER_URI, CS_URI]) this.emit(uri, eventType, structuredClone(session));
    this.notify();
  }

  setPhase(phase: string): void {
    this.phase = phase;
    this.emit(PHASE_URI, "Update", phase);
    this.notify();
  }

  // ---- scripted draft: each method is one observable step ----

  // config overrides the lobby's gameConfig (e.g. { isCustom: true }); memberCount is the party size
  enterLobby(config: Obj = {}, memberCount = 1): void {
    this.lobby = buildLobby(config.queueId ?? this.queueId, config, memberCount);
    this.emit(LOBBY_URI, "Create", structuredClone(this.lobby));
    this.setPhase("Lobby");
  }

  // the lobby changes while the player stays in it (someone joins, readies up, the leader changes mode)
  updateLobby(change: (lobby: Obj) => void): void {
    if (!this.lobby) return;
    change(this.lobby);
    this.emit(LOBBY_URI, "Update", structuredClone(this.lobby));
    this.notify();
  }

  leaveLobby(): void {
    if (!this.lobby) return;
    this.lobby = null;
    this.emit(LOBBY_URI, "Delete", null);
    this.setPhase("None");
  }

  // shaped like an invite from the real client; that the list is resent whole on every change is assumed
  receiveInvite(over: Obj = {}): void {
    const n = this.invites.length + 1;
    this.invites.push({
      invitationId: `invite-${n}`,
      invitationType: "party",
      fromPuuid: `puuid-friend-${n}`,
      fromSummonerName: "",
      state: "Pending",
      timestamp: String(1_700_000_000_000 + n),
      canAcceptInvitation: true,
      restrictions: [],
      ...over,
      gameConfig: { queueId: 440, gameMode: "CLASSIC", mapId: 11, inviteGameType: "RANKED_FLEX_SR", ...over.gameConfig },
    });
    this.emitInvites();
  }

  // the lobby in a friend's chat status, shaped like the real client's
  setFriendParty(puuid: string, queueId: number, size: number, maxPlayers = 5): void {
    const summonerPuuids = Array.from({ length: size }, (_, i) => `${puuid}-${i}`);
    const friend = { id: `${puuid}@chat`, puuid, lol: { pty: JSON.stringify({ partyId: "party", queueId, maxPlayers, summonerPuuids }) } };
    this.friends = [...this.friends.filter((f) => f.puuid !== puuid), friend];
    this.emit(`${FRIENDS_URI}/${friend.id}`, "Update", friend);
  }

  addFriend(puuid: string, over: Obj = {}): void {
    this.friends.push({ id: `${puuid}@chat`, puuid, summonerId: 1000 + this.friends.length, gameName: puuid, name: puuid, icon: 29, availability: "chat", ...over });
  }

  // as recorded: one entry per player, changed in place, which stays after they join, decline or are kicked
  private setInvitation(l: Obj, puuid: string, state: string): void {
    const entry = l.invitations.find((i: Obj) => i.toPuuid === puuid);
    if (entry) entry.state = state;
    else l.invitations.push({ invitationId: "", invitationType: "invalid", toPuuid: puuid, toSummonerName: "", state, timestamp: "0" });
  }

  friendAnswers(puuid: string, answer: "accept" | "decline"): void {
    this.updateLobby((l) => {
      this.setInvitation(l, puuid, answer === "accept" ? "Accepted" : "Declined");
      if (answer === "accept") l.members.push({ ...l.members[0], puuid, isLeader: false, allowedInviteOthers: true, allowedKickOthers: false, allowedToggleInvite: false });
    });
  }

  // response and errors are assumed
  private manageMember(puuid: string, op: string): Response {
    if (!this.lobby?.localMember.isLeader) return fail(400, "Not the leader");
    if (!this.lobby.members.some((m: Obj) => m.puuid === puuid)) return fail(404, "MEMBER_NOT_FOUND");
    this.updateLobby((l) => {
      if (op === "kick") {
        l.members = l.members.filter((m: Obj) => m.puuid !== puuid);
        this.setInvitation(l, puuid, "Kicked");
      } else if (op !== "promote") {
        l.members.find((m: Obj) => m.puuid === puuid).allowedInviteOthers = op === "grant-invite";
      } else {
        for (const m of l.members) m.isLeader = m.allowedKickOthers = m.allowedToggleInvite = m.puuid === puuid;
        l.localMember = l.members.find((m: Obj) => m.puuid === l.localMember.puuid);
      }
    });
    return empty();
  }

  private emitInvites(): void {
    this.emit(INVITES_URI, "Update", structuredClone(this.invites));
    this.notify();
  }

  // errors are assumed
  private answerInvite(id: string, answer: string): Response {
    const invite = this.invites.find((i) => i.invitationId === id && i.state === "Pending");
    if (!invite) return fail(404, "INVITATION_NOT_FOUND");
    this.invites = this.invites.filter((i) => i !== invite);
    this.emitInvites();
    if (answer === "accept") {
      const { queueId, gameMode, mapId } = invite.gameConfig;
      this.enterLobby({ queueId, gameMode, mapId }, 2);
      this.updateLobby((l) => {
        l.localMember.isLeader = false;
        l.members[0].isLeader = false;
        l.members[1].isLeader = true;
      });
    }
    return empty();
  }

  startSearch(): void {
    this.updateLobby((l) => (l.canStartActivity = false));
    this.setPhase("Matchmaking");
  }

  cancelSearch(): void {
    this.updateLobby((l) => (l.canStartActivity = true));
    this.setPhase("Lobby");
  }

  foundMatch(): void {
    this.readyCheck = { state: "InProgress", playerResponse: "None", timer: 0, dodgeWarning: "None", declinerIds: [], suppressUx: false };
    this.setPhase("ReadyCheck");
    this.emit(READY_URI, "Update", { ...this.readyCheck });
  }

  tickReadyCheck(): void {
    if (!this.readyCheck) return;
    this.readyCheck.timer += 1;
    this.emit(READY_URI, "Update", { ...this.readyCheck });
  }

  botsAccept(): void {
    if (!this.readyCheck) return;
    this.readyCheck.state = "EveryoneReady";
    this.emit(READY_URI, "Update", { ...this.readyCheck });
    this.readyCheck = null;
    this.emit(READY_URI, "Delete", null);
    this.notify();
  }

  startChampSelect(): void {
    this.hiddenBans.clear();
    this.session = buildSession(this.localCell, this.queueId);
    this.emitSession("Create");
    this.setPhase("ChampSelect");
  }

  setTimer(phase: string, ms: number): void {
    const session = this.session;
    if (!session) return;
    session.timer = { ...session.timer, phase, adjustedTimeLeftInPhase: ms, totalTimeInPhase: ms };
    this.emitSession("Update");
  }

  beginBanPick(): void {
    this.setTimer("BAN_PICK", 30000);
  }

  // a teammate previews a champion for their pick
  botHover(cell: number, championId: number): void {
    const player = this.findPlayer(cell);
    if (!player) return;
    player.championPickIntent = championId;
    this.emitSession("Update");
  }

  // allies lock visibly; enemy bans stay hidden (completed false, championId 0) until finishBans
  botBans(): void {
    const session = this.session;
    if (!session) return;
    for (const ban of session.actions[0] as Obj[]) {
      if (ban.actorCellId === this.localCell) continue;
      const champion = 100 + ban.actorCellId;
      if (ban.isAllyAction) Object.assign(ban, { championId: champion, completed: true, isInProgress: false });
      else this.hiddenBans.set(ban.actorCellId, champion);
      this.emitSession("Update");
    }
  }

  // the ban timer ends: unlocked bans complete (enemy ones reveal their champion) and the reveal begins
  finishBans(): void {
    const session = this.session;
    if (!session) return;
    for (const ban of session.actions[0] as Obj[]) {
      if (ban.completed) continue;
      Object.assign(ban, { championId: this.hiddenBans.get(ban.actorCellId) ?? ban.championId, completed: true, isInProgress: false });
    }
    session.actions[1][0].isInProgress = true;
    this.emitSession("Update");
  }

  endReveal(): void {
    const session = this.session;
    if (!session) return;
    Object.assign(session.actions[1][0], { isInProgress: false, completed: true });
    this.emitSession("Update");
  }

  startPickRound(round: number): void {
    const group = this.session?.actions[2 + round] as Obj[] | undefined;
    if (!group) return;
    for (const pick of group) pick.isInProgress = true;
    this.emitSession("Update");
  }

  botPicks(round: number): void {
    const session = this.session;
    const group = session?.actions[2 + round] as Obj[] | undefined;
    if (!session || !group) return;
    for (const pick of group) {
      if (pick.actorCellId === this.localCell || pick.completed) continue;
      const champion = 150 + pick.actorCellId;
      Object.assign(pick, { championId: champion, completed: true, isInProgress: false });
      this.findPlayer(pick.actorCellId)!.championId = champion;
      this.emitSession("Update");
    }
  }

  pickRoundDone(round: number): boolean {
    const group = this.session?.actions[2 + round] as Obj[] | undefined;
    return !!group && group.every((a) => a.completed);
  }

  toFinalization(): void {
    this.setTimer("FINALIZATION", 30000);
  }

  startGame(): void {
    this.setTimer("GAME_STARTING", 0);
    this.emitSession("Delete");
    this.session = null;
    this.setPhase("GameStart");
    this.setPhase("InProgress");
  }

  // someone dodged in champ select: the session ends and the queue restarts
  dodge(): void {
    this.emitSession("Delete");
    this.session = null;
    this.setPhase("Matchmaking");
  }

  // the local player ran out of time without acting
  expireAccept(): void {
    if (this.readyCheck?.playerResponse === "None") this.accept();
  }

  expireLocal(type: "ban" | "pick"): void {
    const action = this.localAction(type);
    if (!action || action.completed || !action.isInProgress) return;
    Object.assign(action, { championId: action.championId > 0 ? action.championId : 190 + this.localCell, completed: true, isInProgress: false });
    if (type === "pick") Object.assign(this.findPlayer(this.localCell)!, { championId: action.championId, championPickIntent: 0 });
    this.emitSession("Update");
  }

  localAction(type: "ban" | "pick"): Obj | undefined {
    return (this.session?.actions as Obj[][] | undefined)?.flat().find((a) => a.actorCellId === this.localCell && a.type === type);
  }

  // ---- HTTP ----

  // a teammate sends me a swap offer (or withdraws it with state "available")
  botSwap(kind: SwapKind, cell: number, state: "available" | "received" | "invalid"): void {
    const swap = this.swapList(kind)?.find((x) => x.cellId === cell);
    if (!swap) return;
    swap.state = state.toUpperCase();
    this.emitSession("Update");
  }

  // makes every teammate swappable, as in the recordings (picks with ids 0..3 for cells 0-4 minus mine)
  openSwaps(kind: SwapKind, state = "AVAILABLE"): void {
    const session = this.session;
    if (!session) return;
    session[SWAPS[kind].list] = session.myTeam
      .filter((p: Obj) => p.cellId !== this.localCell)
      .map((p: Obj, i: number) => ({ cellId: p.cellId, id: i, state }));
    this.emitSession("Update");
  }

  private swapList(kind: SwapKind): Obj[] | undefined {
    return this.session?.[SWAPS[kind].list];
  }

  // errors are assumed; transitions are the obvious ones: request -> SENT, cancel -> AVAILABLE, accept completes, decline -> AVAILABLE
  private swapOp(kind: SwapKind, id: number, op: string): Response {
    const swap = this.swapList(kind)?.find((x) => x.id === id);
    if (!swap) return fail(404, "No such swap");
    const next: Record<string, [string, string]> = { request: ["AVAILABLE", "SENT"], cancel: ["SENT", "AVAILABLE"], accept: ["RECEIVED", "BUSY"], decline: ["RECEIVED", "AVAILABLE"] };
    const step = next[op];
    if (!step || swap.state !== step[0]) return fail(500, "Swap is not in the right state");
    swap.state = step[1];
    this.emitSession("Update");
    return empty();
  }

  private findPlayer(cell: number): Obj | undefined {
    return [...(this.session?.myTeam ?? []), ...(this.session?.theirTeam ?? [])].find((p: Obj) => p.cellId === cell);
  }

  private async handle(req: Request, server: Server<undefined>): Promise<Response | undefined> {
    const expected = "Basic " + Buffer.from(`riot:${this.password}`).toString("base64");
    if (req.headers.get("authorization") !== expected) return json({ errorCode: "UNAUTHORIZED", httpStatus: 401 }, 401);
    const path = new URL(req.url).pathname;
    if (path === "/" && req.headers.get("upgrade")?.toLowerCase() === "websocket") {
      return server.upgrade(req) ? undefined : new Response("upgrade failed", { status: 400 });
    }
    let body: unknown;
    const text = req.method === "GET" ? "" : await req.text();
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
    }
    const res = this.route(req.method, path, body);
    if (req.method !== "GET") this.writes.push({ method: req.method, path, body, status: res.status });
    return res;
  }

  private route(method: string, path: string, body: unknown): Response {
    const key = `${method} ${path}`;
    if (key === `GET ${PHASE_URI}`) return json(this.phase);
    if (key === `GET ${READY_URI}`) return this.readyCheck ? json(this.readyCheck) : fail(404, "Not attached to a matchmaking queue.");
    if (key === `POST ${READY_URI}/accept`) return this.accept();
    if (key === `POST ${READY_URI}/decline`) return this.decline();
    if (key === "GET /lol-game-queues/v1/queues") {
      if (!this.queuesReady) return fail(404, "Queues have not yet been received."); // assumed
      // availability values other than "Available" are assumed; custom and unlisted-by-the-phone queues are included on purpose
      const ids = [400, 420, 430, 440, 450, 480, 1750, 2400, 3100];
      return json(ids.map((id) => ({ id, name: `Queue ${id}`, category: id === 3100 ? "Custom" : "PvP", queueAvailability: this.disabledQueues.has(id) ? "QueueDisabled" : "Available" })));
    }
    if (key === `GET ${FRIENDS_URI}`) return json(this.friends);
    if (key === `GET ${INVITES_URI}`) return json(this.invites);
    const answer = method === "POST" && path.startsWith(`${INVITES_URI}/`) ? /^([^/]+)\/(accept|decline)$/.exec(path.slice(INVITES_URI.length + 1)) : null;
    if (answer) return this.answerInvite(decodeURIComponent(answer[1]!), answer[2]!);
    if (method === "GET" && path.startsWith(SUMMONER_URI)) {
      const puuid = decodeURIComponent(path.slice(SUMMONER_URI.length));
      return json({ puuid, displayName: "", internalName: "", gameName: puuid === "puuid-0" ? "Me" : puuid.replace(/^puuid-(friend-)?/, "Friend "), tagLine: "EUW", profileIconId: 588 });
    }
    if (method === "GET" && path.startsWith(RANKED_URI)) {
      const ranks = this.ranks[decodeURIComponent(path.slice(RANKED_URI.length))];
      if (ranks === null) return fail(500, "Ranked stats unavailable"); // assumed
      const entry = (queueType: string, [tier, division]: [string, string] = ["", "NA"]) => ({ queueType, tier, division, leaguePoints: 0 });
      return json({ queueMap: { RANKED_SOLO_5x5: entry("RANKED_SOLO_5x5", ranks?.solo), RANKED_FLEX_SR: entry("RANKED_FLEX_SR", ranks?.flex) } });
    }
    const manage = method === "POST" ? /^\/lol-lobby\/v3\/lobby\/members\/([^/]+)\/(kick|promote|grant-invite|revoke-invite)$/.exec(path) : null;
    if (manage) return this.manageMember(decodeURIComponent(manage[1]!), manage[2]!);
    if (key === `POST ${LOBBY_URI}/invitations`) {
      const list = body as Obj[];
      if (!this.lobby || !Array.isArray(list)) return fail(400, "Bad invitations"); // assumed
      this.updateLobby((l) => list.forEach((i) => this.setInvitation(l, i.toPuuid, "Pending")));
      return json(list.map((i) => ({ ...i, state: "Pending" })));
    }
    if (key === `GET ${LOBBY_URI}`) return this.lobby ? json(this.lobby) : fail(404, "Invalid URI format");
    if (key === `POST ${LOBBY_URI}`) {
      const queueId = (body as Obj | undefined)?.queueId;
      if (!Number.isInteger(queueId)) return fail(400, "Bad queue"); // assumed
      if (this.phase !== "None" && this.phase !== "Lobby") return fail(400, "Cannot create a lobby now"); // assumed
      const config = { queueId, ...MODE_CONFIG[queueId] };
      if (this.lobby) this.updateLobby((l) => Object.assign(l.gameConfig, { gameMode: "CLASSIC", mapId: 11, maxLobbySize: 5, showPositionSelector: true, ...config }));
      else this.enterLobby(config);
      return json(this.lobby);
    }
    // response and errors are assumed
    if (key === `DELETE ${LOBBY_URI}`) {
      if (!this.lobby) return fail(404, "LOBBY_NOT_FOUND");
      this.leaveLobby();
      return empty();
    }
    if (key === `POST ${LOBBY_URI}/matchmaking/search`) {
      // errors are assumed
      if (!this.lobby || !this.lobby.canStartActivity || !this.lobby.localMember.isLeader) return fail(400, "Cannot start the activity");
      this.startSearch();
      return empty();
    }
    // response and errors are assumed
    if (key === "POST /lol-lobby/v1/lobby/custom/start-champ-select") {
      if (!this.lobby?.gameConfig.isCustom || !this.lobby.localMember.isLeader) return fail(400, "Not a custom game lobby");
      this.startSearch();
      return json({ success: true, failedPlayers: [] });
    }
    if (key === `PUT ${LOBBY_URI}/members/localMember/position-preferences`) {
      const { firstPreference, secondPreference } = (body ?? {}) as Obj;
      if (!this.lobby || typeof firstPreference !== "string" || typeof secondPreference !== "string") return fail(400, "Bad preferences"); // assumed
      this.updateLobby((l) => {
        for (const m of [l.localMember, l.members[0]]) Object.assign(m, { firstPositionPreference: firstPreference, secondPositionPreference: secondPreference });
      });
      return empty();
    }
    if (key === `DELETE ${LOBBY_URI}/matchmaking/search`) {
      if (this.phase !== "Matchmaking") return fail(404, "Not attached to a matchmaking queue.");
      this.cancelSearch();
      return empty();
    }
    if (key === `GET ${CS_URI}`) return this.session ? json(this.session) : fail(404, "No active delegate");
    if (key === "GET /lol-champ-select/v1/pickable-champion-ids") return this.session ? json(OWNED.map((c) => c.id)) : fail(404, "No active delegate");
    // the real client answered [-1] to this most of the time
    if (key === "GET /lol-champ-select/v1/bannable-champion-ids") return this.session ? json([-1]) : fail(404, "No active delegate");
    if (key === "GET /lol-champ-select/v1/all-grid-champions") return this.session ? json(POOL) : fail(404, "No active delegate");
    if (key === "GET /lol-champions/v1/owned-champions-minimal") {
      return this.ownedReady ? json(OWNED) : fail(404, "Champion data has not yet been received.");
    }
    // the payload shape is a guess: the real client's has not been recorded
    if (key === "GET /lol-game-settings/v1/input-settings") return json({ GameEvents: { evtCastAvatarSpell1: "[D]", evtCastAvatarSpell2: "[F]" } });
    if (key === "PATCH /lol-champ-select/v1/session/my-selection") return this.setSelection(body);
    if (key === "GET /lol-game-data/assets/v1/ward-skins.json") return json(WARDS);
    // ward 3 is left unowned; the inventory and loadout shapes are guesses
    if (key === "GET /lol-inventory/v2/inventory/WARD_SKIN") return json([1, 2].map((itemId) => ({ itemId, inventoryType: "WARD_SKIN", owned: true })));
    if (key === "GET /lol-loadouts/v4/loadouts/scope/account") return json([{ id: LOADOUT_ID, loadout: { WARD_SKIN_SLOT: { inventoryType: "WARD_SKIN", itemId: this.wardId } } }]);
    if (key === `PATCH /lol-loadouts/v4/loadouts/${LOADOUT_ID}`) return this.setWard(body);
    if (key === "GET /lol-champ-select/v1/skin-carousel-skins") return this.session ? json(this.skinCarousel()) : fail(404, "No active delegate");

    const swap = /^POST \/lol-champ-select\/v1\/session\/(champion-swaps|pick-order-swaps|position-swaps)\/(\d+)\/(request|cancel|accept|decline)$/.exec(key);
    if (swap) return this.swapOp(SWAP_KINDS.find((k) => SWAPS[k].path === swap[1])!, Number(swap[2]), swap[3]!);

    const action = /^(PATCH|POST) \/lol-champ-select\/v1\/session\/actions\/(\d+)(\/complete)?$/.exec(key);
    if (action) return this.actOn(action[1]!, Number(action[2]), action[3] !== undefined, body);

    return this.perks(method, path, body) ?? fail(404, `Unknown endpoint ${key}`);
  }

  private accept(): Response {
    if (!this.readyCheck || this.readyCheck.playerResponse !== "None") return fail(500, "Not in a ready check"); // assumed
    this.readyCheck.playerResponse = "Accepted";
    this.emit(READY_URI, "Update", { ...this.readyCheck });
    this.notify();
    return empty();
  }

  private decline(): Response {
    if (!this.readyCheck || this.readyCheck.playerResponse !== "None") return fail(500, "Not in a ready check"); // assumed
    this.readyCheck.playerResponse = "Declined";
    this.emit(READY_URI, "Update", { ...this.readyCheck });
    this.notify();
    return empty();
  }

  private actOn(method: string, actionId: number, complete: boolean, body: unknown): Response {
    const session = this.session;
    if (!session) return fail(404, "No active delegate");
    const action = (session.actions as Obj[][]).flat().find((a) => a.id === actionId);
    // error statuses and messages below are assumed
    if (!action) return fail(404, "Unknown action");
    if (action.actorCellId !== this.localCell) return fail(500, "Not your action");
    // bans are not open during planning even though the client reports them in progress (assumed)
    if (action.type === "ban" && session.timer.phase === "PLANNING") return fail(500, "Bans are not open yet");
    // declaring intent: a hover on my own pending pick, before its turn (assumed to be accepted like a normal hover)
    // a PATCH with completed: true hovers and locks in at once
    const locksIn = !complete && (body as Obj | undefined)?.completed === true;
    const intent = !complete && !locksIn && action.type === "pick" && !action.isInProgress && !action.completed;
    if (!intent && (!action.isInProgress || action.completed)) return fail(500, "Action is not in progress");

    if (!complete) {
      const championId = (body as Obj | undefined)?.championId;
      if (method !== "PATCH" || !Number.isInteger(championId) || championId <= 0) return fail(400, "Bad champion");
      action.championId = championId;
      if (action.type === "pick") this.findPlayer(this.localCell)!.championPickIntent = championId;
      if (!locksIn) {
        this.emitSession("Update");
        return empty();
      }
    }

    const champion = action.championId;
    const taken = (session.actions as Obj[][]).flat().some((a) => a.completed && a.championId === champion && champion > 0);
    if (champion <= 0 || taken) return fail(500, "Champion not available");
    if (action.type === "pick" && champion > OWNED_COUNT) return fail(500, "Champion not owned"); // assumed
    if (action.type === "ban" && champion > POOL_COUNT) return fail(500, "Unknown champion"); // assumed
    const teammateHovered = (session.myTeam as Obj[]).some((p) => p.cellId !== this.localCell && p.championPickIntent === champion);
    if (action.type === "ban" && session.disallowBanningTeammateHoveredChampions && teammateHovered) {
      return fail(500, "Champion is hovered by a teammate"); // assumed
    }
    Object.assign(action, { completed: true, isInProgress: false });
    if (action.type === "pick") Object.assign(this.findPlayer(this.localCell)!, { championId: champion, championPickIntent: 0, selectedSkinId: champion * 1000 });
    this.emitSession("Update");
    return empty();
  }

  private skinCarousel(): Obj[] {
    const me = this.findPlayer(this.localCell);
    return me && me.championId > 0 ? buildSkins(me.championId) : [];
  }

  private setSelection(body: unknown): Response {
    const skinId = (body as Obj | undefined)?.selectedSkinId;
    return skinId === undefined ? this.setSpells(body) : this.setSkin(skinId);
  }

  private setSkin(skinId: unknown): Response {
    const me = this.session && this.findPlayer(this.localCell);
    if (!me) return fail(404, "No active delegate");
    const unlocked = this.skinCarousel().flatMap((s) => [s, ...s.childSkins]).some((s) => s.id === skinId && s.unlocked);
    if (!unlocked) return fail(500, "Skin not owned"); // assumed
    me.selectedSkinId = skinId;
    this.emitSession("Update");
    return empty();
  }

  private setWard(body: unknown): Response {
    const wardId = (body as { loadout?: { WARD_SKIN_SLOT?: { itemId?: unknown } } } | undefined)?.loadout?.WARD_SKIN_SLOT?.itemId;
    if (typeof wardId !== "number") return fail(400, "Bad loadout");
    this.wardId = wardId;
    return empty();
  }

  private setSpells(body: unknown): Response {
    const me = this.session && this.findPlayer(this.localCell);
    const { spell1Id, spell2Id } = (body ?? {}) as Obj;
    if (!this.session || !me) return fail(404, "No active delegate");
    if (!Number.isInteger(spell1Id) || !Number.isInteger(spell2Id)) return fail(400, "Bad spells");
    Object.assign(me, { spell1Id, spell2Id });
    this.emitSession("Update");
    return empty();
  }

  private perks(method: string, path: string, body: unknown): Response | null {
    const current = () => this.pages.find((p) => p.current);
    const publish = () => {
      this.emit("/lol-perks/v1/pages", "Update", this.pages);
      this.emit("/lol-perks/v1/currentpage", "Update", current() ?? null);
      this.notify();
    };
    if (path === "/lol-perks/v1/pages" && method === "GET") return json(this.pages);
    if (path === "/lol-perks/v1/currentpage" && method === "GET") return current() ? json(current()) : fail(404, "No current page");
    if (path === "/lol-perks/v1/currentpage" && method === "PUT") {
      if (!this.pages.some((p) => p.id === body)) return fail(404, "Unknown page");
      for (const p of this.pages) Object.assign(p, { current: p.id === body, isActive: p.id === body });
      publish();
      return empty();
    }
    if (path === "/lol-perks/v1/pages" && method === "POST") {
      const page = body as Obj;
      if (this.pages.length >= MAX_RUNE_PAGES) return fail(400, "Max pages reached"); // assumed cap
      if (!Array.isArray(page?.selectedPerkIds) || page.selectedPerkIds.length !== 9) return fail(400, "Invalid page");
      const created = { ...page, id: this.nextPageId++, isValid: true, isEditable: true, isDeletable: true, isActive: false, current: false };
      if (page.current) for (const p of this.pages) Object.assign(p, { current: false, isActive: false });
      this.pages.push(Object.assign(created, page.current ? { current: true, isActive: true } : {}));
      publish();
      return json(created);
    }
    // shaped like the real client's answer (fields it sends that the agent does not read are left out)
    if (method === "GET" && /^\/lol-perks\/v1\/recommended-pages\/champion\/\d+\/position\/[^/]+\/map\/\d+$/.test(path)) {
      const page = (ids: number[], primaryPerkStyleId: number, secondaryPerkStyleId: number, descriptor: string, attribute: string) => ({
        isDefaultPosition: true,
        keystone: { id: ids[0], recommendationDescriptor: descriptor },
        perks: ids.map((id) => ({ id, name: `Perk ${id}` })),
        primaryPerkStyleId,
        secondaryPerkStyleId,
        primaryRecommendationAttribute: attribute,
      });
      return json([
        page([8112, 8126, 8140, 8106, 8226, 8237, 5008, 5008, 5011], 8100, 8200, "Combo Damage", "kMana"),
        page([8229, 8226, 8210, 8237, 8304, 8347, 5008, 5010, 5011], 8200, 8300, "", ""),
      ]);
    }
    const one = /^\/lol-perks\/v1\/pages\/(\d+)$/.exec(path);
    if (one) {
      const page = this.pages.find((p) => p.id === Number(one[1]));
      if (!page) return fail(404, "Unknown page");
      if (method === "PUT") {
        Object.assign(page, body as Obj);
        publish();
        return json(page);
      }
      if (method === "DELETE") {
        this.pages = this.pages.filter((p) => p !== page);
        publish();
        return empty();
      }
    }
    return null;
  }
}
