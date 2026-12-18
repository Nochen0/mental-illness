import type { ChampSelect, CommandErrorCode, MyAction } from "@mental-illness/protocol";

export type ActionRequest = { kind: "hover" | "pick" | "ban"; actionId: number; championId: number };

export type GuardResult = { ok: true; action: MyAction } | { ok: false; error: CommandErrorCode };

// hover on a pending action (e.g. planning-phase intent) is rejected until we see how the client does it on Windows
export function checkAction(cs: ChampSelect | null, req: ActionRequest): GuardResult {
  if (!cs) return { ok: false, error: "notInChampSelect" };
  if (!cs.supported) return { ok: false, error: "unsupportedMode" };
  const action = cs.myActions.find((a) => a.actionId === req.actionId);
  if (!action) return { ok: false, error: "actionNotFound" };
  if (action.status !== "inProgress") return { ok: false, error: "notYourTurn" };
  if (req.kind !== "hover" && action.type !== req.kind) return { ok: false, error: "typeMismatch" };
  if (cs.unavailableChampionIds.includes(req.championId)) return { ok: false, error: "championUnavailable" };
  return { ok: true, action };
}
