import { useSessionSelector } from "../hooks/useSessionSelector";

// nothing about updates may cover or crowd a ready check or draft
export function useUpdateHeld(): boolean {
  return useSessionSelector((s) => s.status.kind === "connected" && ["Matchmaking", "ReadyCheck", "ChampSelect"].includes(s.state.phase));
}
