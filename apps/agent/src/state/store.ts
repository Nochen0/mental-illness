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

  // whole seconds since the phase became Matchmaking, null when not queueing
  queueSeconds(): number | null {
    return this.queuedAt === null ? null : Math.max(0, Math.floor((Date.now() - this.queuedAt) / 1000));
  }

  update(patch: Partial<AgentState>): void {
    const next = { ...this.state, ...patch };
    if (next.phase !== "Matchmaking") this.queuedAt = null;
    else if (this.queuedAt === null) this.queuedAt = Date.now();
    const events = diffState(this.state, next);
    if (events.length === 0) return;
    this.state = next;
    for (const listener of this.listeners) listener(events, next);
  }

  // used when the client goes away: nothing we knew about it is still true
  reset(): void {
    this.update({ ...initialState });
  }
}
