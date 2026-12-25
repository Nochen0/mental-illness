import { invoke } from "@tauri-apps/api/core";
import { useCallback, useEffect, useState } from "react";
import { agentCall, type AgentStatus } from "../agentApi";

const POLL_MS = 1000;

export type Agent =
  | { kind: "starting" }
  | { kind: "down"; error: string }
  | { kind: "up"; status: AgentStatus };

// the agent may be one started from a terminal, so reachability decides, not our own child process
async function read(): Promise<Agent> {
  try {
    return { kind: "up", status: await agentCall<AgentStatus>("GET", "/status") };
  } catch {
    const error = await invoke<string | null>("agent_error");
    return error ? { kind: "down", error } : { kind: "starting" };
  }
}

export function useAgent() {
  const [agent, setAgent] = useState<Agent>({ kind: "starting" });

  const refresh = useCallback(async () => {
    const next = await read();
    // an unchanged poll keeps the old object, so nothing rerenders
    setAgent((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  }, []);

  useEffect(() => {
    void refresh();
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  return { agent, refresh };
}
