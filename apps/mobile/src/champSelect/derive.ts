import type { MyAction, Player, SupportedChampSelect } from "@mental-illness/protocol";

export type Focus =
  | { kind: "myBan"; action: MyAction }
  | { kind: "myPick"; action: MyAction }
  | { kind: "waitBans" }
  | { kind: "waitPick"; cellIds: number[] }
  | { kind: "other"; label: string };

const OTHER_LABEL: Record<SupportedChampSelect["phase"], string> = {
  planning: "Planning",
  banPick: "Champ select",
  finalization: "Final picks",
  gameStarting: "Game starting",
  unknown: "Champ select",
};

// Bans are simultaneous, and picks come in pairs (c0, then c5 and c6, then c1 and c2, ...), so "how many cells are active"
// cannot tell the two apart. Ban phase is told by: this queue has bans, and either both teams still have active cells or
// the enemy bans have not been revealed yet (the reveal ends the ban phase).
function waitingOnBans(cs: SupportedChampSelect): boolean {
  if (!cs.myActions.some((a) => a.type === "ban")) return false;
  const mine = new Set(cs.myTeam.map((p) => p.cellId));
  const activeMine = cs.activeCellIds.filter((c) => mine.has(c)).length;
  const spansBothTeams = activeMine > 0 && activeMine < cs.activeCellIds.length;
  return spansBothTeams || !cs.bans.some((b) => !b.isAlly);
}

// What the phone should be showing right now.
export function focusOf(cs: SupportedChampSelect): Focus {
  const mine = cs.myActions.find((a) => a.status === "inProgress");
  if (mine) return mine.type === "ban" ? { kind: "myBan", action: mine } : { kind: "myPick", action: mine };
  if (cs.phase !== "banPick" || cs.activeCellIds.length === 0) return { kind: "other", label: OTHER_LABEL[cs.phase] };
  return waitingOnBans(cs) ? { kind: "waitBans" } : { kind: "waitPick", cellIds: cs.activeCellIds };
}

export const isMyTurn = (focus: Focus): boolean => focus.kind === "myBan" || focus.kind === "myPick";

export const phaseLabel = (focus: Focus): string =>
  focus.kind === "myBan" || focus.kind === "waitBans" ? "Ban phase" : focus.kind === "myPick" || focus.kind === "waitPick" ? "Pick phase" : focus.label;

export const listKind = (focus: Focus): "bannable" | "pickable" =>
  focus.kind === "myBan" || focus.kind === "waitBans" ? "bannable" : "pickable";

export const findPlayer = (cs: SupportedChampSelect, cellId: number): Player | undefined =>
  [...cs.myTeam, ...cs.theirTeam].find((p) => p.cellId === cellId);

const ROLE_NAME: Record<string, string> = { top: "Top", jungle: "Jungle", middle: "Mid", bottom: "Bot", utility: "Support" };
export const roleName = (position: string): string | null => ROLE_NAME[position] ?? null;

// Names are only known for the local player, so everyone else is labelled by role (teammates) or by number (enemies).
export function playerLabel(player: Player, index: number, ally: boolean): string {
  if (player.name) return player.name;
  if (player.isLocal) return "You";
  if (ally) return roleName(player.position) ?? `Teammate ${index + 1}`;
  return `Enemy ${index + 1}`;
}

const QUEUE_NAMES: Record<number, string> = { 400: "Normal Draft", 420: "Ranked Solo/Duo", 440: "Ranked Flex", 3110: "Custom Draft" };
export const queueName = (queueId: number | null): string => (queueId === null ? "Queue" : (QUEUE_NAMES[queueId] ?? `Queue ${queueId}`));

// Assumption: the ready check runs 12 seconds. The agent only tells us how many have elapsed.
export const READY_CHECK_SECONDS = 12;
export const readyCheckLeft = (secondsElapsed: number): number => Math.max(0, READY_CHECK_SECONDS - Math.floor(secondsElapsed));

export const remainingMs = (endAt: number, now: number): number => Math.max(0, endAt - now);

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// Five ban slots per team, placed by cell so a ban never jumps between slots. Enemy bans are hidden until revealed.
export function banSlots(cs: SupportedChampSelect): { ally: (number | null)[]; enemy: (number | null)[]; mySlot: number } {
  const bySide = (team: Player[], isAlly: boolean) => {
    const cells = team.map((p) => p.cellId).sort((a, b) => a - b);
    return Array.from({ length: 5 }, (_, i) => {
      const cell = cells[i];
      const ban = cs.bans.find((b) => b.isAlly === isAlly && b.cellId === cell);
      return ban ? ban.championId : null;
    });
  };
  const allyCells = cs.myTeam.map((p) => p.cellId).sort((a, b) => a - b);
  return { ally: bySide(cs.myTeam, true), enemy: bySide(cs.theirTeam, false), mySlot: allyCells.indexOf(cs.localCellId) };
}
