import type { RunePageInput } from "@mental-illness/protocol";
import { LcuHttp, LcuHttpError } from "./rest";

const CS = "/lol-champ-select/v1";
const PERKS = "/lol-perks/v1";
const LOADOUTS = "/lol-loadouts/v4/loadouts";
export const LOBBY = "/lol-lobby/v2/lobby";
export const FRIENDS = "/lol-chat/v1/friends";
export const INVITES = "/lol-lobby/v2/received-invitations";

// the client's own path for a champion trade is champion-swaps
const SWAP_PATHS = { trade: "champion-swaps", pickOrder: "pick-order-swaps", position: "position-swaps" } as const;

// reads return the raw body (or null when the client answers non-2xx, e.g. 404 outside of a draft);
// writes throw LcuHttpError on non-2xx. Raw bodies are translated elsewhere.
export class LcuApi {
  constructor(private readonly http: LcuHttp) {}

  private async read(path: string): Promise<unknown | null> {
    const res = await this.http.request("GET", path);
    return res.status >= 200 && res.status < 300 ? res.body : null;
  }

  private async write(method: string, path: string, body?: unknown): Promise<unknown> {
    const res = await this.http.request(method, path, body);
    if (res.status < 200 || res.status >= 300) throw new LcuHttpError(method, path, res.status, res.body);
    return res.body;
  }

  getPhase = () => this.read("/lol-gameflow/v1/gameflow-phase");
  getReadyCheck = () => this.read("/lol-matchmaking/v1/ready-check");
  getGameQueues = () => this.read("/lol-game-queues/v1/queues");
  getLobby = () => this.read(LOBBY);
  getInvites = () => this.read(INVITES);
  getFriends = () => this.read(FRIENDS);
  getSummoner = (puuid: string) => this.read(`/lol-summoner/v2/summoners/puuid/${encodeURIComponent(puuid)}`);
  getRankedStats = (puuid: string) => this.read(`/lol-ranked/v1/ranked-stats/${encodeURIComponent(puuid)}`);
  getChampSelectSession = () => this.read(`${CS}/session`);
  getPickableChampionIds = () => this.read(`${CS}/pickable-champion-ids`);
  getBannableChampionIds = () => this.read(`${CS}/bannable-champion-ids`);
  getAllGridChampions = () => this.read(`${CS}/all-grid-champions`);
  getOwnedChampions = () => this.read("/lol-champions/v1/owned-champions-minimal");
  // empty until my pick is locked
  getSkinCarousel = () => this.read(`${CS}/skin-carousel-skins`);
  getWardCatalog = () => this.read("/lol-game-data/assets/v1/ward-skins.json");
  getWardInventory = () => this.read("/lol-inventory/v2/inventory/WARD_SKIN");
  getAccountLoadout = () => this.read(`${LOADOUTS}/scope/account`);
  getInputSettings = () => this.read("/lol-game-settings/v1/input-settings");
  getRunePages = () => this.read(`${PERKS}/pages`);
  getRecommendedRunePages = (championId: number, position: string, mapId: number) =>
    this.read(`${PERKS}/recommended-pages/champion/${championId}/position/${encodeURIComponent(position)}/map/${mapId}`);

  acceptReadyCheck = () => this.write("POST", "/lol-matchmaking/v1/ready-check/accept");
  declineReadyCheck = () => this.write("POST", "/lol-matchmaking/v1/ready-check/decline");

  // also what the client does to change the mode of the lobby you are in
  createLobby = (queueId: number) => this.write("POST", LOBBY, { queueId });
  // never recorded
  leaveLobby = () => this.write("DELETE", LOBBY);
  // never recorded, only listed in the client's API help
  answerInvite = (id: string, answer: "accept" | "decline") => this.write("POST", `${INVITES}/${encodeURIComponent(id)}/${answer}`);
  // both ids, as in the client's own invitation type; whether one is enough is unknown
  inviteToLobby = (summonerId: number, puuid: string) => this.write("POST", `${LOBBY}/invitations`, [{ toSummonerId: summonerId, toPuuid: puuid }]);
  // v3 takes the puuid where v2 takes the summoner id
  manageMember = (puuid: string, op: "kick" | "promote" | "grant-invite" | "revoke-invite") => this.write("POST", `/lol-lobby/v3/lobby/members/${encodeURIComponent(puuid)}/${op}`);
  startSearch = () => this.write("POST", `${LOBBY}/matchmaking/search`);
  // custom games have their own start call; never recorded, only listed in the client's API help
  startCustomChampSelect = () => this.write("POST", "/lol-lobby/v1/lobby/custom/start-champ-select");
  // the client's own words for no preference is UNSELECTED
  setPositions = (first: string | null, second: string | null) =>
    this.write("PUT", `${LOBBY}/members/localMember/position-preferences`, {
      firstPreference: (first ?? "UNSELECTED").toUpperCase(),
      secondPreference: (second ?? "UNSELECTED").toUpperCase(),
    });
  cancelSearch = () => this.write("DELETE", `${LOBBY}/matchmaking/search`);

  hoverAction = (actionId: number, championId: number) =>
    this.write("PATCH", `${CS}/session/actions/${actionId}`, { championId });

  completeAction = (actionId: number) => this.write("POST", `${CS}/session/actions/${actionId}/complete`);

  // One PATCH with completed: true is the usual way to lock in. The separate hover and POST .../complete is the fallback:
  // the first real-client run showed hover working while the bare complete call did not, and the cause was not visible.
  async lockIn(actionId: number, championId: number, log: (message: string, data?: unknown) => void = () => {}): Promise<void> {
    try {
      log("lockIn: PATCH completed", { actionId, championId });
      await this.write("PATCH", `${CS}/session/actions/${actionId}`, { championId, completed: true });
      log("lockIn: PATCH ok");
    } catch (err) {
      if (!(err instanceof LcuHttpError)) throw err;
      log("lockIn: PATCH refused, trying hover then complete", { status: err.status, body: JSON.stringify(err.body)?.slice(0, 300) });
      await this.hoverAction(actionId, championId);
      log("lockIn: hover ok");
      await this.completeAction(actionId);
      log("lockIn: complete ok");
    }
  }

  swap = (kind: "trade" | "pickOrder" | "position", id: number, op: "request" | "cancel" | "accept" | "decline") =>
    this.write("POST", `${CS}/session/${SWAP_PATHS[kind]}/${id}/${op}`);

  setSpells = (spell1Id: number, spell2Id: number) =>
    this.write("PATCH", `${CS}/session/my-selection`, { spell1Id, spell2Id });

  // assumed: the recording shows selectedSkinId on my-selection but never a write to it
  setSkin = (skinId: number) => this.write("PATCH", `${CS}/session/my-selection`, { selectedSkinId: skinId });

  // assumed: the body was never recorded from the real client
  setWard = (loadoutId: string, wardId: number) =>
    this.write("PATCH", `${LOADOUTS}/${encodeURIComponent(loadoutId)}`, { loadout: { WARD_SKIN_SLOT: { inventoryType: "WARD_SKIN", itemId: wardId } } });

  // the body is the bare page id
  selectRunePage = (pageId: number) => this.write("PUT", `${PERKS}/currentpage`, pageId);

  createRunePage = (page: RunePageInput & { isTemporary?: boolean }) => this.write("POST", `${PERKS}/pages`, { ...page, current: true });

  updateRunePage = (pageId: number, page: RunePageInput) => this.write("PUT", `${PERKS}/pages/${pageId}`, page);

  deleteRunePage = (pageId: number) => this.write("DELETE", `${PERKS}/pages/${pageId}`);
}
