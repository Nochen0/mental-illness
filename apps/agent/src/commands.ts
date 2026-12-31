import { CREATABLE_QUEUES, isPostGame, type Command, type CommandData, type CommandErrorCode, type Lobby, type Player, type RunePageInput } from "@mental-illness/protocol";
import { checkAction, checkSwap } from "./champSelect/guards";
import { bannableChampionIds, pickableChampionIds } from "./champSelect/lists";
import type { PrefsStore } from "./config/prefs";
import type { LcuApi } from "./lcu/api";
import type { LcuConnection } from "./lcu/connection";
import { LcuAuthError, LcuHttpError, LcuUnavailableError } from "./lcu/rest";
import {
  translateAccountLoadout,
  translateChampionIds,
  translateChampionPool,
  translateFriends,
  translateInvites,
  translateLobby,
  translateOwnedChampionIds,
  translatePhase,
  translateQueueAvailability,
  translateReadyCheck,
  translateRecommendedRunePages,
  translateRunePages,
  translateSkins,
  translateSpellKeys,
  translateWards,
} from "./lcu/translate";
import type { Logger } from "./log";
import type { AgentStore } from "./state/store";

// a failed command may still carry data, e.g. the current prefs after a staleRev
export type CommandResult = { ok: true; data?: CommandData } | { ok: false; error: CommandErrorCode; data?: CommandData };

// the one page the agent writes recommended and edited runes to, so the player's own pages stay untouched
export const SCRATCH_PAGE_NAME = "Mobile";
// recommendations are only asked for on Summoner's Rift
const SUMMONERS_RIFT_MAP_ID = 11;

// Keys and value types of a response with long text cut short, for logging a payload whose shape is not known yet.
function shapeOf(value: unknown, depth = 0): unknown {
  if (typeof value === "string") return value.length > 40 ? `${value.slice(0, 40)}…` : value;
  if (Array.isArray(value)) return depth >= 3 ? `[${value.length}]` : { length: value.length, first: shapeOf(value[0], depth + 1), last: value.length > 1 ? shapeOf(value[value.length - 1], depth + 1) : undefined };
  if (value && typeof value === "object") {
    if (depth >= 3) return "{…}";
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shapeOf(v, depth + 1)]));
  }
  return value;
}

const isPageCap = (err: unknown): boolean => err instanceof LcuHttpError && /max pages/i.test(JSON.stringify(err.body) ?? "");

const CREATABLE_QUEUE_IDS: ReadonlySet<number> = new Set(CREATABLE_QUEUES.map((q) => q.queueId));

const fail = (error: CommandErrorCode): CommandResult => ({ ok: false, error });

// setPush is about the calling phone, so the phone server answers it itself
export type ClientCommand = Exclude<Command, { name: "setPush" }>;

// Commands run one at a time, so two phones (or one double tap) cannot interleave their LCU calls.
export class CommandHandler {
  private queue: Promise<unknown> = Promise.resolve();
  private poolLogged = false;

  constructor(
    private readonly conn: LcuConnection,
    private readonly store: AgentStore,
    private readonly logger: Logger,
    private readonly prefs: PrefsStore | null = null,
  ) {}

  run(command: ClientCommand): Promise<CommandResult> {
    const result = this.queue.then(() => this.execute(command));
    this.queue = result.catch(() => {});
    return result;
  }

  private async execute(command: ClientCommand): Promise<CommandResult> {
    this.logger.info("command start", { command });
    // prefs belong to the PC, not the League client, so they stay editable while it is closed
    if (command.name === "setPrefs") return this.setPrefs(command.baseRev, command.values);
    const api = this.conn.api;
    if (!api) {
      this.logger.warn("command refused: no LCU connection", { command: command.name });
      return fail("lcuUnavailable");
    }
    const started = Date.now();
    try {
      const result = await this.dispatch(api, command);
      this.logger.info("command result", { command: command.name, ok: result.ok, error: result.ok ? undefined : result.error, ms: Date.now() - started });
      return result;
    } catch (err) {
      const result = this.mapError(command, err);
      this.logger.info("command result", { command: command.name, ok: false, error: result.ok ? undefined : result.error, thrown: String(err), ms: Date.now() - started });
      return result;
    }
  }

  private async setPrefs(baseRev: number, values: unknown): Promise<CommandResult> {
    if (!this.prefs) return fail("invalid");
    const result = await this.prefs.set(baseRev, values);
    this.logger.info("command result", { command: "setPrefs", ok: result.ok, error: result.ok ? undefined : result.error });
    return result.ok ? { ok: true, data: { kind: "prefs", prefs: result.prefs } } : { ok: false, error: result.error, data: { kind: "prefs", prefs: result.prefs } };
  }

  private mapError(command: ClientCommand, err: unknown): CommandResult {
    if (err instanceof LcuAuthError) {
      this.conn.invalidate();
      return fail("lcuUnavailable");
    }
    if (err instanceof LcuUnavailableError) return fail("lcuUnavailable");
    // the client's error body is logged, never sent to the phone
    const body = err instanceof LcuHttpError ? JSON.stringify(err.body)?.slice(0, 300) : undefined;
    this.logger.warn("command failed", { command: command.name, error: err instanceof LcuHttpError ? err.message : String(err), body });
    return fail("lcuError");
  }

  // null unless the client itself says the player is in a lobby and not queueing
  private async freshLobby(api: LcuApi): Promise<Lobby | null> {
    return translatePhase(await api.getPhase()) === "Lobby" ? translateLobby(await api.getLobby()) : null;
  }

  private async dispatch(api: LcuApi, command: ClientCommand): Promise<CommandResult> {
    switch (command.name) {
      case "setPrefs":
        return this.setPrefs(command.baseRev, command.values);
      case "accept": {
        // the cached state may be stale by a second: ask the client again before pressing the button
        const fresh = translateReadyCheck(await api.getReadyCheck());
        if (!fresh || fresh.state !== "inProgress" || fresh.playerResponse !== "none") return fail("notReadyCheck");
        await api.acceptReadyCheck();
        return { ok: true };
      }
      case "decline": {
        const fresh = translateReadyCheck(await api.getReadyCheck());
        if (!fresh || fresh.state !== "inProgress" || fresh.playerResponse !== "none") return fail("notReadyCheck");
        await api.declineReadyCheck();
        return { ok: true };
      }
      case "listQueues":
        return this.listQueues(api);
      case "createLobby": {
        const { phase, lobby } = this.store.current;
        if (!CREATABLE_QUEUE_IDS.has(command.queueId)) return fail("unsupportedMode");
        // from no lobby or a finished game, or the leader changing the mode of the one they are in; never while queueing or in a game
        if (phase !== "None" && phase !== "Lobby" && !isPostGame(phase)) return fail("cannotCreateLobby");
        if (phase === "Lobby" && !lobby?.isLeader) return fail("cannotCreateLobby");
        await api.createLobby(command.queueId);
        return { ok: true };
      }
      case "leaveLobby":
        // the store reports a custom game that is starting as still in the lobby, so only the client's own phase will do
        if (translatePhase(await api.getPhase()) !== "Lobby") return fail("notInLobby");
        await api.leaveLobby();
        return { ok: true };
      case "acceptInvite": {
        // joining from a queue or a game would pull the player out of it
        const phase = translatePhase(await api.getPhase());
        if (phase !== "None" && phase !== "Lobby" && !(phase && isPostGame(phase))) return fail("inviteUnavailable");
        const invite = translateInvites(await api.getInvites()).find((i) => i.id === command.inviteId);
        if (!invite?.canAccept) return fail("inviteUnavailable");
        await api.answerInvite(invite.id, "accept");
        return { ok: true };
      }
      case "declineInvite": {
        const invite = translateInvites(await api.getInvites()).find((i) => i.id === command.inviteId);
        if (!invite) return fail("inviteUnavailable");
        await api.answerInvite(invite.id, "decline");
        return { ok: true };
      }
      case "listFriends": {
        const raw = await api.getFriends();
        if (raw === null) return fail("lcuError");
        const friends = translateFriends(raw);
        return { ok: true, data: { kind: "friends", friends: friends.map(({ summonerId: _, ...friend }) => friend) } };
      }
      case "inviteFriend": {
        const lobby = await this.freshLobby(api);
        if (!lobby) return fail("notInLobby");
        const { puuid } = command;
        const isFull = lobby.maxMembers > 0 && lobby.members.length >= lobby.maxMembers;
        const isInvited = lobby.members.some((m) => m.puuid === puuid) || lobby.invited.some((i) => i.puuid === puuid && i.state === "pending");
        if (!lobby.canInvite || isFull || isInvited) return fail("cannotInvite");
        const friend = translateFriends(await api.getFriends()).find((f) => f.puuid === puuid);
        if (!friend || friend.availability === "offline") return fail("friendUnavailable");
        await api.inviteToLobby(friend.summonerId, friend.puuid);
        return { ok: true };
      }
      case "kickMember":
      case "promoteMember":
      case "setMemberCanInvite": {
        const lobby = await this.freshLobby(api);
        if (!lobby) return fail("notInLobby");
        const allowed = { kickMember: lobby.canKick, promoteMember: lobby.isLeader, setMemberCanInvite: lobby.canToggleInvites }[command.name];
        if (!allowed) return fail("notAllowed");
        const member = lobby.members.find((m) => m.puuid === command.puuid);
        if (!member || member.isLocal) return fail("memberUnavailable");
        if (command.name === "setMemberCanInvite") {
          if (member.canInvite !== command.canInvite) await api.manageMember(member.puuid, command.canInvite ? "grant-invite" : "revoke-invite");
        } else {
          await api.manageMember(member.puuid, command.name === "kickMember" ? "kick" : "promote");
        }
        return { ok: true };
      }
      case "startQueue": {
        if (this.store.current.phase !== "Lobby") return fail("notInLobby");
        // like accept: the cached lobby may be a second old, so ask the client again before pressing play
        const lobby = translateLobby(await api.getLobby());
        if (!lobby) return fail("notInLobby");
        if (!lobby.isLeader || !lobby.canStart || lobby.rankGapTooLarge) return fail("cannotStartQueue");
        if (lobby.isCustom) return this.startCustomGame(api);
        await api.startSearch();
        return { ok: true };
      }
      case "setPositions": {
        if (this.store.current.phase !== "Lobby") return fail("notInLobby");
        const lobby = translateLobby(await api.getLobby());
        if (!lobby) return fail("notInLobby");
        if (!lobby.positions) return fail("unsupportedMode");
        const { first, second } = command;
        // fill is only ever the first choice and takes no second; the same lane cannot be both
        if (lobby.isCustom && second !== null) return fail("invalid");
        if (second === "fill" || (first === "fill" && second !== null) || (first !== null && first === second)) return fail("invalid");
        await api.setPositions(first, second);
        return { ok: true };
      }
      case "cancelQueue":
        if (this.store.current.phase !== "Matchmaking") return fail("notInQueue");
        await api.cancelSearch();
        return { ok: true };
      case "hover":
      case "pick":
      case "ban": {
        const guard = checkAction(this.store.current.champSelect, {
          kind: command.name,
          actionId: command.actionId,
          championId: command.championId,
        });
        const cs = this.store.current.champSelect?.supported ? this.store.current.champSelect : null;
        this.logger.info("action guard", {
          command: command.name,
          actionId: command.actionId,
          championId: command.championId,
          guard: guard.ok ? "ok" : guard.error,
          phase: cs?.phase,
          myActions: cs?.myActions,
          unavailableHasChampion: cs?.unavailableChampionIds.includes(command.championId),
        });
        if (!guard.ok) return fail(guard.error);
        if (command.name === "hover") await api.hoverAction(command.actionId, command.championId);
        else await api.lockIn(command.actionId, command.championId, (m, d) => this.logger.info(m, d));
        return { ok: true };
      }
      case "swap": {
        const guard = checkSwap(this.store.current.champSelect, { kind: command.kind, op: command.op, id: command.id });
        this.logger.info("swap guard", { ...command, guard: guard.ok ? "ok" : guard.error, state: guard.ok ? guard.swap.state : undefined });
        if (!guard.ok) return fail(guard.error);
        await api.swap(command.kind, command.id, command.op);
        return { ok: true };
      }
      case "setSpells": {
        const cs = this.store.current.champSelect;
        if (!cs) return fail("notInChampSelect");
        if (!cs.supported) return fail("unsupportedMode");
        await api.setSpells(command.spell1Id, command.spell2Id);
        return { ok: true };
      }
      case "listSkins": {
        const me = this.lockedPlayer();
        if (typeof me === "string") return fail(me);
        const skins = translateSkins(await api.getSkinCarousel(), me.championId);
        return skins ? { ok: true, data: { kind: "skins", championId: me.championId, skins } } : fail("lcuError");
      }
      case "setSkin": {
        const me = this.lockedPlayer();
        if (typeof me === "string") return fail(me);
        const skins = translateSkins(await api.getSkinCarousel(), me.championId);
        if (!skins?.some((s) => (s.unlocked && s.id === command.skinId) || s.chromas.some((c) => c.unlocked && c.id === command.skinId))) return fail("skinUnavailable");
        await api.setSkin(command.skinId);
        return { ok: true };
      }
      case "listWards": {
        const refused = this.draftRefusal();
        if (refused) return fail(refused);
        const wards = await this.readWards(api);
        if (!wards) return fail("lcuError");
        const loadout = await this.readLoadout(api);
        return { ok: true, data: { kind: "wards", wards, selectedId: loadout?.wardId ?? null } };
      }
      case "setWard": {
        const refused = this.draftRefusal();
        if (refused) return fail(refused);
        const wards = await this.readWards(api);
        if (!wards) return fail("lcuError");
        if (!wards.some((w) => w.id === command.wardId)) return fail("wardUnavailable");
        const loadout = await this.readLoadout(api);
        if (!loadout) return fail("lcuError");
        await api.setWard(loadout.id, command.wardId);
        return { ok: true };
      }
      case "listChampions":
        return this.listChampions(api, command.kind);
      case "getSpellKeys":
        // best effort: when the settings cannot be read the phone just shows no key labels
        return { ok: true, data: { kind: "spellKeys", keys: translateSpellKeys(await api.getInputSettings().catch(() => null)) } };
      case "listRunePages": {
        const pages = translateRunePages(await api.getRunePages());
        return pages ? { ok: true, data: { kind: "runePages", pages } } : fail("lcuError");
      }
      case "listRecommendedRunes":
        return this.listRecommendedRunes(api);
      case "setScratchRunePage":
        return this.setScratchRunePage(api, command.page);
      case "selectRunePage":
        await api.selectRunePage(command.pageId);
        return { ok: true };
      case "saveRunePage":
        // at the page cap the client refuses; we do not delete the user's pages to make room
        if (command.pageId === undefined) await api.createRunePage(command.page);
        else await api.updateRunePage(command.pageId, command.page);
        return { ok: true };
    }
  }

  // The recording shows custom lobbies going through matchmaking to champ select, but not which call started them,
  // so the normal search is tried when the custom start is refused.
  private async startCustomGame(api: LcuApi): Promise<CommandResult> {
    try {
      const body = (await api.startCustomChampSelect()) as { success?: unknown } | null;
      this.logger.info("custom start", { response: shapeOf(body) });
      return body?.success === false ? fail("cannotStartQueue") : { ok: true };
    } catch (err) {
      if (!(err instanceof LcuHttpError)) throw err;
      this.logger.info("custom start refused, trying matchmaking search", { status: err.status, body: JSON.stringify(err.body)?.slice(0, 300) });
      await api.startSearch();
      return { ok: true };
    }
  }

  private draftRefusal(): CommandErrorCode | null {
    const cs = this.store.current.champSelect;
    if (!cs) return "notInChampSelect";
    return cs.supported ? null : "unsupportedMode";
  }

  // neither payload was recorded, so the shape is logged when it does not translate
  private async readWards(api: LcuApi) {
    const [catalog, inventory] = await Promise.all([api.getWardCatalog(), api.getWardInventory()]);
    const wards = translateWards(catalog, inventory);
    if (!wards?.length) this.logger.info("wards untranslated", { catalog: shapeOf(catalog), inventory: shapeOf(inventory) });
    return wards;
  }

  private async readLoadout(api: LcuApi) {
    const raw = await api.getAccountLoadout();
    const loadout = translateAccountLoadout(raw);
    if (!loadout || loadout.wardId === null) this.logger.info("account loadout", { shape: shapeOf(raw) });
    return loadout;
  }

  // me, once I have a champion to choose a skin for
  private lockedPlayer(): Player | CommandErrorCode {
    const cs = this.store.current.champSelect;
    if (!cs) return "notInChampSelect";
    if (!cs.supported) return "unsupportedMode";
    const me = cs.myTeam.find((p) => p.isLocal);
    return me?.pickLocked && me.championId > 0 ? me : "skinUnavailable";
  }

  // The curated modes the client says are available. When its answer cannot be read, all of them are offered and the
  // client has the last word when the lobby is created.
  private async listQueues(api: LcuApi): Promise<CommandResult> {
    const raw = await api.getGameQueues();
    const availability = translateQueueAvailability(raw);
    const status = CREATABLE_QUEUES.map((q) => `${q.queueId}:${availability?.get(q.queueId) ?? "absent"}`).join(",");
    this.logger.info("queues", { answered: raw !== null, recognised: availability !== null, curated: status, shape: availability ? undefined : shapeOf(Array.isArray(raw) ? raw[0] : raw) });
    const ids = CREATABLE_QUEUES.map((q) => q.queueId).filter((id) => !availability || availability.get(id) === "Available");
    return { ok: true, data: { kind: "queues", queueIds: ids } };
  }

  private async listRecommendedRunes(api: LcuApi): Promise<CommandResult> {
    const cs = this.store.current.champSelect;
    if (!cs) return fail("notInChampSelect");
    if (!cs.supported) return fail("unsupportedMode");
    const me = cs.myTeam.find((p) => p.isLocal);
    // without a champion and a role there is nothing to ask for; the phone then only offers the player's own pages
    if (!me || me.championId <= 0 || !me.position) {
      this.logger.info("recommended runes skipped", { championId: me?.championId, position: me?.position });
      return { ok: true, data: { kind: "recommendedRunes", pages: [] } };
    }
    const raw = await api.getRecommendedRunePages(me.championId, me.position, SUMMONERS_RIFT_MAP_ID);
    const pages = translateRecommendedRunePages(raw);
    // when nothing translates the shape is logged, to see what the client sent
    this.logger.info("recommended runes", {
      championId: me.championId,
      position: me.position,
      answered: raw !== null,
      translated: pages?.length ?? 0,
      shape: pages?.length ? undefined : shapeOf(Array.isArray(raw) ? raw[0] : raw),
    });
    return { ok: true, data: { kind: "recommendedRunes", pages: pages ?? [] } };
  }

  private async setScratchRunePage(api: LcuApi, input: RunePageInput): Promise<CommandResult> {
    const pages = translateRunePages(await api.getRunePages());
    if (!pages) return fail("lcuError");
    const page = { ...input, name: SCRATCH_PAGE_NAME };
    const existing = pages.find((p) => p.name === SCRATCH_PAGE_NAME && p.isEditable);
    if (!existing) return this.createScratchPage(api, page);
    await api.updateRunePage(existing.id, page);
    if (!existing.isCurrent) await api.selectRunePage(existing.id);
    return { ok: true };
  }

  // At the page cap the client refuses a normal page, so a temporary one is tried. The player's pages are never deleted or overwritten to make room.
  private async createScratchPage(api: LcuApi, page: RunePageInput): Promise<CommandResult> {
    try {
      await api.createRunePage(page);
      return { ok: true };
    } catch (err) {
      if (!isPageCap(err)) throw err;
    }
    try {
      await api.createRunePage({ ...page, isTemporary: true });
      this.logger.info("temporary rune page created");
      return { ok: true };
    } catch (err) {
      if (!isPageCap(err)) throw err;
      return fail("runePagesFull");
    }
  }

  // The grid payload was never recorded: its entry shape and every id with the client's name for it, once, to see what it holds.
  private logPoolOnce(raw: unknown): void {
    if (this.poolLogged || !Array.isArray(raw)) return;
    this.poolLogged = true;
    const names = raw.map((e) => `${(e as { id?: unknown })?.id}:${(e as { name?: unknown })?.name ?? ""}`);
    this.logger.info("ban pool", { count: raw.length, entry: shapeOf(raw[0]), champions: names.join(",") });
  }

  private async listChampions(api: LcuApi, kind: "owned" | "pickable" | "bannable"): Promise<CommandResult> {
    const done = (championIds: number[]): CommandResult => ({ ok: true, data: { kind: "champions", championIds } });
    if (kind === "owned") {
      const ids = translateOwnedChampionIds(await api.getOwnedChampions());
      return ids ? done(ids) : fail("lcuError");
    }
    const cs = this.store.current.champSelect;
    if (!cs) return fail("notInChampSelect");
    if (!cs.supported) return fail("unsupportedMode");
    if (kind === "pickable") {
      const ids = translateChampionIds(await api.getPickableChampionIds());
      return ids ? done(pickableChampionIds(cs, ids)) : fail("lcuError");
    }
    // bans come from the all-champions grid, never from the owned list
    const rawPool = await api.getAllGridChampions();
    this.logPoolOnce(rawPool);
    const pool = translateChampionPool(rawPool);
    return pool ? done(bannableChampionIds(cs, pool)) : fail("lcuError");
  }
}
