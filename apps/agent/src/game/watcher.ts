import type { AgentState } from "@mental-illness/protocol";
import { LOOPBACK } from "../lcu/rest";
import type { Logger } from "../log";
import type { AgentStore } from "../state/store";

export const GAME_POLL_MS = 4000;
// a mode that never reports a start must not read as loading for the whole game
const GIVE_UP_MS = 10 * 60_000;
const TIMEOUT_MS = 2000;

export type GameWatcherOptions = {
  store: AgentStore;
  port: number;
  logger: Logger;
  pollMs?: number;
  giveUpMs?: number;
};

// The League client's phase turns InProgress when the game process launches. Whether the loading screen is over is
// only known to the game itself, so its Live Client Data API is asked until the match has started.
export class GameWatcher {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private inGame = false;
  // bumped whenever a game is entered or left: a reply to an older request is dropped
  private run = 0;
  private off: (() => void) | null = null;

  constructor(private readonly opts: GameWatcherOptions) {}

  start(): void {
    this.off = this.opts.store.subscribe(() => this.evaluate());
    this.evaluate();
  }

  stop(): void {
    this.off?.();
    this.halt();
  }

  private evaluate(): void {
    const inGame = this.opts.store.current.phase === "InProgress";
    if (inGame === this.inGame) return;
    this.inGame = inGame;
    this.halt();
    if (inGame) void this.poll(this.run, Date.now() + (this.opts.giveUpMs ?? GIVE_UP_MS));
  }

  private halt(): void {
    this.run += 1;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private async poll(run: number, giveUpAt: number): Promise<void> {
    const started = await this.matchStarted();
    if (run !== this.run) return;
    if (started) return this.publish("running");
    if (Date.now() >= giveUpAt) {
      this.opts.logger.warn("game never reported a start, no longer asking");
      return this.publish(null);
    }
    this.publish("loading");
    this.timer = setTimeout(() => void this.poll(run, giveUpAt), this.opts.pollMs ?? GAME_POLL_MS);
  }

  // while loading the port first refuses connections, then answers 404
  private async matchStarted(): Promise<boolean> {
    // the certificate is self-signed, which is only acceptable because the host is fixed to loopback
    const init = { tls: { rejectUnauthorized: false }, signal: AbortSignal.timeout(TIMEOUT_MS) };
    try {
      const res = await fetch(`https://${LOOPBACK}:${this.opts.port}/liveclientdata/eventdata`, init);
      if (!res.ok) return false;
      const body = (await res.json()) as { Events?: { EventName?: string }[] } | null;
      return body?.Events?.some((e) => e.EventName === "GameStart") ?? false;
    } catch {
      return false;
    }
  }

  private publish(game: AgentState["game"]): void {
    if (this.opts.store.current.game === game) return;
    this.opts.logger.info("game", { game });
    this.opts.store.update({ game });
  }
}
