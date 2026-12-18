import type { Command, CommandData, CommandErrorCode } from "@mental-illness/protocol";
import { checkAction } from "./champSelect/guards";
import { bannableChampionIds, pickableChampionIds } from "./champSelect/lists";
import type { LcuApi } from "./lcu/api";
import type { LcuConnection } from "./lcu/connection";
import { LcuAuthError, LcuHttpError, LcuUnavailableError } from "./lcu/rest";
import {
  translateChampionIds,
  translateChampionPool,
  translateOwnedChampionIds,
  translateReadyCheck,
  translateRunePages,
  translateSpellKeys,
} from "./lcu/translate";
import type { Logger } from "./log";
import type { AgentStore } from "./state/store";

export type CommandResult = { ok: true; data?: CommandData } | { ok: false; error: CommandErrorCode };

const fail = (error: CommandErrorCode): CommandResult => ({ ok: false, error });

// Commands run one at a time, so two phones (or one double tap) cannot interleave their LCU calls.
export class CommandHandler {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly conn: LcuConnection,
    private readonly store: AgentStore,
    private readonly logger: Logger,
  ) {}

  run(command: Command): Promise<CommandResult> {
    const result = this.queue.then(() => this.execute(command));
    this.queue = result.catch(() => {});
    return result;
  }

  private async execute(command: Command): Promise<CommandResult> {
    const api = this.conn.api;
    if (!api) return fail("lcuUnavailable");
    try {
      return await this.dispatch(api, command);
    } catch (err) {
      return this.mapError(command, err);
    }
  }

  private mapError(command: Command, err: unknown): CommandResult {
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

  private async dispatch(api: LcuApi, command: Command): Promise<CommandResult> {
    switch (command.name) {
      case "accept": {
        // the cached state may be stale by a second: ask the client again before pressing the button
        const fresh = translateReadyCheck(await api.getReadyCheck());
        if (!fresh || fresh.state !== "inProgress" || fresh.playerResponse !== "none") return fail("notReadyCheck");
        await api.acceptReadyCheck();
        return { ok: true };
      }
      case "hover":
      case "pick":
      case "ban": {
        const guard = checkAction(this.store.current.champSelect, {
          kind: command.name,
          actionId: command.actionId,
          championId: command.championId,
        });
        if (!guard.ok) return fail(guard.error);
        if (command.name === "hover") await api.hoverAction(command.actionId, command.championId);
        else await api.lockIn(command.actionId, command.championId);
        return { ok: true };
      }
      case "setSpells": {
        const cs = this.store.current.champSelect;
        if (!cs) return fail("notInChampSelect");
        if (!cs.supported) return fail("unsupportedMode");
        await api.setSpells(command.spell1Id, command.spell2Id);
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
    const pool = translateChampionPool(await api.getAllGridChampions());
    return pool ? done(bannableChampionIds(cs, pool)) : fail("lcuError");
  }
}
