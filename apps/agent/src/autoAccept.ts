import { AUTO_ACCEPT_MAX_DELAY, autoAcceptTarget, type PcPrefsState } from "@mental-illness/protocol";
import type { CommandResult } from "./commands";
import type { Logger } from "./log";
import type { AgentStore } from "./state/store";

const RETRY_MS = 500;

export type AutoAccepterOptions = {
  store: AgentStore;
  prefs: () => PcPrefsState;
  onPrefsChange: (listener: () => void) => () => void;
  accept: () => Promise<CommandResult>;
  logger: Logger;
};

// Accepts the ready check for the player when the PC's prefs say so. Delays are measured on the client's ready-check
// timer, re-anchored on every update, so neither this process's clock drift nor the phone's clock is involved.
export class AutoAccepter {
  private timer: ReturnType<typeof setTimeout> | null = null;
  // set once this ready check has been fired on or answered; cleared when the ready check ends
  private done = false;
  private firing = false;
  // what the running timer was computed from; other store updates must not restart it
  private anchor: { elapsed: number; target: number } | null = null;
  private offStore: (() => void) | null = null;
  private offPrefs: (() => void) | null = null;

  constructor(private readonly opts: AutoAccepterOptions) {}

  start(): void {
    this.offStore = this.opts.store.subscribe(() => this.evaluate());
    this.offPrefs = this.opts.onPrefsChange(() => this.evaluate());
    this.evaluate();
  }

  stop(): void {
    this.offStore?.();
    this.offPrefs?.();
    this.clearTimer();
  }

  private evaluate(): void {
    const { phase, readyCheck } = this.opts.store.current;
    if (phase !== "ReadyCheck" || !readyCheck || readyCheck.state !== "inProgress") {
      this.done = false;
      return this.cancel("ready check over");
    }
    if (this.done || this.firing) return;
    if (!readyCheck.canAccept) {
      this.done = true;
      return this.cancel("answered");
    }
    const target = autoAcceptTarget(this.opts.prefs().values.autoAccept);
    if (target === null) return this.cancel("off");

    this.publish(target);
    const elapsed = readyCheck.secondsElapsed;
    // past the cutoff an accept that might land late still beats a certain miss
    if (elapsed >= target || elapsed >= AUTO_ACCEPT_MAX_DELAY) return void this.fire(target);
    if (this.timer && this.anchor?.elapsed === elapsed && this.anchor.target === target) return;
    this.clearTimer();
    this.anchor = { elapsed, target };
    this.timer = setTimeout(() => void this.fire(target), (target - elapsed) * 1000);
  }

  private async fire(target: number): Promise<void> {
    this.clearTimer();
    this.firing = true;
    this.opts.logger.info("auto-accept firing", { target, elapsed: this.opts.store.current.readyCheck?.secondsElapsed });
    let result = await this.opts.accept();
    if (!result.ok && result.error !== "notReadyCheck" && this.stillPending()) {
      await new Promise((r) => setTimeout(r, RETRY_MS));
      if (this.stillPending()) result = await this.opts.accept();
    }
    this.firing = false;
    this.done = true;
    if (result.ok) this.opts.logger.info("auto-accept accepted");
    else this.opts.logger.warn("auto-accept failed", { error: result.error });
    this.publish(null);
  }

  private stillPending(): boolean {
    const { phase, readyCheck } = this.opts.store.current;
    return phase === "ReadyCheck" && readyCheck?.canAccept === true && autoAcceptTarget(this.opts.prefs().values.autoAccept) !== null;
  }

  private cancel(reason: string): void {
    if (this.timer) this.opts.logger.info("auto-accept cancelled", { reason });
    this.clearTimer();
    this.publish(null);
  }

  private clearTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.anchor = null;
  }

  // deferred: this runs inside a store listener, and a nested update would reach later listeners before the current event
  private publish(at: number | null): void {
    queueMicrotask(() => {
      if (this.opts.store.current.autoAcceptAt !== at) this.opts.store.update({ autoAcceptAt: at });
    });
  }
}
