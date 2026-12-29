import type { Address } from "../../agent/src/network";
import type { PairingPayload, PcPrefsState, Phase } from "@mental-illness/protocol";
import { invoke } from "@tauri-apps/api/core";

export type AgentStatus = {
  // agents that predate the desktop showing it leave it out
  protocol?: number;
  lcu: "connected" | "disconnected";
  phase: Phase;
  pairing: { open: boolean; expiresAt: number | null };
  deviceCount: number;
  prefs: PcPrefsState;
};
export type Device = { deviceId: string; name: string; createdAt: string };
export type Pairing = { expiresAt: number; url: string; addresses: Address[]; qrSvg: string; payload: PairingPayload };

type Method = "GET" | "POST" | "PUT" | "DELETE";

export const agentRequest = <T>(method: Method, path: string, body?: unknown) =>
  invoke<{ status: number; body: T }>("agent_request", { method, path, body: body ?? null });

export async function agentCall<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const reply = await agentRequest<T>(method, path, body);
  if (reply.status !== 200) throw new Error(`the agent answered ${reply.status}`);
  return reply.body;
}
