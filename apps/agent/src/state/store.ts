import { initialState, type AgentState, type StateEvent } from "@mental-illness/protocol";
import { diffState } from "./diff";

export type StoreListener = (events: StateEvent[], next: AgentState) => void;

export class AgentStore {
  private state: AgentState = initialState;
  private queuedAt: number | null = null;
  // when the client last reported champ select, which is what its msLeft counts from
  private champSelectAt = 0;
  private readonly listeners = new Set<StoreListener>();

  get current(): AgentState {
    return this.state;
  }

  subscribe(listener: StoreListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  // whole seconds since the queue started (a ready check doesn't reset it), null when not queueing
  private queueSeconds(): number | null {
    return this.queuedAt === null ? null : Math.max(0, Math.floor((Date.now() - this.queuedAt) / 1000));
  }

  // the state for a phone that has just connected or lost track, with its clocks brought up to now
  snapshot(): AgentState {
    const cs = this.state.champSelect;
    const champSelect = cs?.supported ? { ...cs, msLeft: Math.max(0, cs.msLeft - (Date.now() - this.champSelectAt)) } : cs;
    return { ...this.state, champSelect, queueSeconds: this.queueSeconds() };
  }

  update(patch: Partial<AgentState>): void {
    if (patch.champSelect) this.champSelectAt = Date.now();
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
