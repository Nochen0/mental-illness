import type { ChampSelect, CommandErrorCode, MyAction } from "@mental-illness/protocol";
import { teammateHoverIds } from "./lists";

export type ActionRequest = { kind: "hover" | "pick" | "ban"; actionId: number; championId: number };

export type GuardResult = { ok: true; action: MyAction } | { ok: false; error: CommandErrorCode };

// Bans and picks only work in the ban/pick phase and only on an in-progress action. The client reports the ban action as
// in progress during planning too, but bans are not open yet. Declaring intent is a hover on my pending pick action, seen
// in recordings as a teammate's pickIntent changing during planning; the write itself has not run against a real client yet.
export function checkAction(cs: ChampSelect | null, req: ActionRequest): GuardResult {
  if (!cs) return { ok: false, error: "notInChampSelect" };
  if (!cs.supported) return { ok: false, error: "unsupportedMode" };
  const action = cs.myActions.find((a) => a.actionId === req.actionId);
  if (!action) return { ok: false, error: "actionNotFound" };
  const declaringIntent =
    req.kind === "hover" && action.type === "pick" && action.status === "pending" && (cs.phase === "planning" || cs.phase === "banPick");
  if (!declaringIntent && (action.status !== "inProgress" || cs.phase !== "banPick")) return { ok: false, error: "notYourTurn" };
  if (req.kind !== "hover" && action.type !== req.kind) return { ok: false, error: "typeMismatch" };
  if (cs.unavailableChampionIds.includes(req.championId)) return { ok: false, error: "championUnavailable" };
  if (action.type === "ban" && cs.bansBlockTeammateHovers && teammateHoverIds(cs).includes(req.championId)) {
    return { ok: false, error: "championUnavailable" };
  }
  return { ok: true, action };
}
