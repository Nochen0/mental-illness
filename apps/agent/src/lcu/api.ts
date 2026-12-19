import type { RunePageInput } from "@mental-illness/protocol";
import { LcuHttp, LcuHttpError } from "./rest";

const CS = "/lol-champ-select/v1";
const PERKS = "/lol-perks/v1";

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
  getChampSelectSession = () => this.read(`${CS}/session`);
  getPickableChampionIds = () => this.read(`${CS}/pickable-champion-ids`);
  getBannableChampionIds = () => this.read(`${CS}/bannable-champion-ids`);
  getAllGridChampions = () => this.read(`${CS}/all-grid-champions`);
  getOwnedChampions = () => this.read("/lol-champions/v1/owned-champions-minimal");
  getInputSettings = () => this.read("/lol-game-settings/v1/input-settings");
  getRunePages = () => this.read(`${PERKS}/pages`);
  getRecommendedRunePages = (championId: number, position: string, mapId: number) =>
    this.read(`${PERKS}/recommended-pages/champion/${championId}/position/${encodeURIComponent(position)}/map/${mapId}`);

  acceptReadyCheck = () => this.write("POST", "/lol-matchmaking/v1/ready-check/accept");

  hoverAction = (actionId: number, championId: number) =>
    this.write("PATCH", `${CS}/session/actions/${actionId}`, { championId });

  completeAction = (actionId: number) => this.write("POST", `${CS}/session/actions/${actionId}/complete`);

  // One PATCH with completed: true is the usual way to lock in. The separate hover and POST .../complete is the fallback:
  // the first real-client run showed hover working while the bare complete call did not, and the cause was not visible.
  async lockIn(actionId: number, championId: number, log: (message: string, data?: unknown) => void = () => {}): Promise<void> {
    if (championId === 0) return this.skipAction(actionId, log);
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

  // Skipping a ban. The client answered a PATCH with championId 0 and completed: true with 200 but left the action in progress,
  // so this clears the hover and completes the action as two plain calls. What each call answered and what the action looks
  // like afterwards is logged, since whether the client takes a skip this way has not been confirmed.
  private async skipAction(actionId: number, log: (message: string, data?: unknown) => void): Promise<void> {
    const cut = (body: unknown) => JSON.stringify(body)?.slice(0, 300);
    log("skip: clearing hover", { actionId });
    log("skip: hover answered", { body: cut(await this.hoverAction(actionId, 0)) });
    log("skip: completing", { actionId });
    log("skip: complete answered", { body: cut(await this.completeAction(actionId)) });
    const session = (await this.getChampSelectSession()) as { actions?: Array<Array<{ id?: number }>> } | null;
    const after = session?.actions?.flat().find((a) => a.id === actionId);
    log("skip: action afterwards", { action: after });
  }

  setSpells = (spell1Id: number, spell2Id: number) =>
    this.write("PATCH", `${CS}/session/my-selection`, { spell1Id, spell2Id });

  // the body is the bare page id
  selectRunePage = (pageId: number) => this.write("PUT", `${PERKS}/currentpage`, pageId);

  createRunePage = (page: RunePageInput & { isTemporary?: boolean }) => this.write("POST", `${PERKS}/pages`, { ...page, current: true });

  updateRunePage = (pageId: number, page: RunePageInput) => this.write("PUT", `${PERKS}/pages/${pageId}`, page);

  deleteRunePage = (pageId: number) => this.write("DELETE", `${PERKS}/pages/${pageId}`);
}
