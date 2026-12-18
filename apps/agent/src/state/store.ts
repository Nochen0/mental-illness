import { initialState, type AgentState, type StateEvent } from "@mental-illness/protocol";
import { diffState } from "./diff";

export type StoreListener = (events: StateEvent[], next: AgentState) => void;

export class AgentStore {
  private state: AgentState = initialState;
  private readonly listeners = new Set<StoreListener>();

  get current(): AgentState {
    return this.state;
  }

  subscribe(listener: StoreListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  update(patch: Partial<AgentState>): void {
    const next = { ...this.state, ...patch };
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
