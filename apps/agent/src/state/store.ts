import { initialState, type AgentState, type StateEvent } from "@mental-illness/protocol";
import { diffState } from "./diff";

export type StoreListener = (events: StateEvent[], next: AgentState) => void;

export class AgentStore {
  private state: AgentState = initialState;
  private queuedAt: number | null = null;
  private readonly listeners = new Set<StoreListener>();

  get current(): AgentState {
    return this.state;
  }

  subscribe(listener: StoreListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  // whole seconds since the queue started (a ready check doesn't reset it), null when not queueing
  queueSeconds(): number | null {
    return this.queuedAt === null ? null : Math.max(0, Math.floor((Date.now() - this.queuedAt) / 1000));
  }

  update(patch: Partial<AgentState>): void {
    const next = { ...this.state, ...patch };
    // a custom game goes from lobby to champ select; the client passes through these phases without showing them
    if (next.lobby?.isCustom && (next.phase === "Matchmaking" || next.phase === "ReadyCheck")) {
      next.phase = "Lobby";
      next.readyCheck = null;
    }
    // a ready check keeps the clock: if someone declines, the client goes back to searching with the same time in queue
    if (next.phase !== "Matchmaking" && next.phase !== "ReadyCheck") this.queuedAt = null;
    else if (next.phase === "Matchmaking" && this.queuedAt === null) this.queuedAt = Date.now();
    if (next.phase !== "InProgress") next.game = null;
    const events = diffState(this.state, next);
    if (events.length === 0) return;
    this.state = next;
    for (const listener of this.listeners) listener(events, next);
  }

  // used when the client goes away: nothing we knew about it is still true; the PC's prefs are not about the client
  reset(): void {
    this.update({ ...initialState, prefs: this.state.prefs });
  }
}
