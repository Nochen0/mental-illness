import type { AgentState } from "@mental-illness/protocol";
import type { DeviceStore, Push } from "../config/devices";
import type { Logger } from "../log";
import type { AgentStore } from "../state/store";

export const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const TIMEOUT_MS = 5000;
const RETRY_MS = 1000;

export type PushKind = "matchFound" | "gameStarted";

export type PushNotifierOptions = {
  store: AgentStore;
  devices: DeviceStore;
  logger: Logger;
  url?: string;
};

type Ticket = { status: "ok" | "error"; message?: string; details?: { error?: string } };

// channel ids and the category are created by the phone app
function message(kind: PushKind, auto: boolean) {
  if (kind === "gameStarted") return { title: "Match started", body: "Your match has started.", channelId: "match-started", ttl: 300 };
  const base = { title: "Match found", channelId: "match-found", ttl: 10 };
  // the agent is answering for the player, so the alert informs instead of asking
  return auto ? { ...base, body: "Auto-accepting on your PC." } : { ...base, body: "Accept before the timer runs out.", categoryId: "match-found" };
}

// Pushes go through Expo's service, so they reach a phone whose app is closed.
export class PushNotifier {
  private off: (() => void) | null = null;
  private announced = false;
  private wasLoading = false;

  constructor(private readonly opts: PushNotifierOptions) {}

  start(): void {
    this.off = this.opts.store.subscribe(() => this.evaluate(this.opts.store.current));
    this.evaluate(this.opts.store.current);
  }

  stop(): void {
    this.off?.();
  }

  private evaluate({ phase, readyCheck, game, prefs }: AgentState): void {
    // once per ready check, however often its timer updates
    if (phase !== "ReadyCheck" || readyCheck?.state !== "inProgress") this.announced = false;
    else if (!this.announced && readyCheck.playerResponse === "none") {
      this.announced = true;
      void this.send("matchFound", (prefs?.values.autoAccept.mode ?? "off") !== "off");
    }
    // only a loading screen seen to end is announced, not a match that was already running
    if (this.wasLoading && game === "running") void this.send("gameStarted", false);
    this.wasLoading = game === "loading";
  }

  private async send(kind: PushKind, auto: boolean): Promise<void> {
    const wanted = (p: Push) => (kind === "matchFound" ? p.matchFound : p.gameStarted);
    const targets = this.opts.devices.pushTargets().filter(wanted);
    if (targets.length === 0) return;
    const content = message(kind, auto);
    // deviceId tells a phone paired with several PCs which one this is
    const body = JSON.stringify(targets.map((t) => ({ ...content, to: t.token, priority: "high", data: { kind, deviceId: t.deviceId } })));
    try {
      const tickets = await this.post(body);
      for (const [i, ticket] of tickets.entries()) {
        if (ticket.status !== "error") continue;
        this.opts.logger.warn("push refused", { kind, error: ticket.details?.error, message: ticket.message?.replace(/PushToken\[[^\]]*\]/g, "PushToken[redacted]") });
        const target = targets[i];
        if (target && ticket.details?.error === "DeviceNotRegistered") await this.opts.devices.setPush(target.deviceId, null);
      }
      this.opts.logger.info("push sent", { kind, phones: targets.length });
    } catch (err) {
      this.opts.logger.warn("push failed", { kind, error: String(err) });
    }
  }

  private async post(body: string, retry = true): Promise<Ticket[]> {
    let res: Response;
    try {
      res = await fetch(this.opts.url ?? EXPO_PUSH_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.status >= 500 || res.status === 429) throw new Error(`push service answered ${res.status}`);
    } catch (err) {
      if (!retry) throw err;
      await new Promise((r) => setTimeout(r, RETRY_MS));
      return this.post(body, false);
    }
    if (!res.ok) throw new Error(`push service answered ${res.status}`);
    return ((await res.json()) as { data?: Ticket[] }).data ?? [];
  }
}
