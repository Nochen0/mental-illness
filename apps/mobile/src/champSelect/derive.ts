import { READY_CHECK_SECONDS } from "@mental-illness/protocol";
import { CREATABLE_QUEUES, type QueueGroup } from "@mental-illness/protocol";
import type { Lobby, LobbyMember, MyAction, Player, SupportedChampSelect, Swap } from "@mental-illness/protocol";

export type Focus =
  | { kind: "intent"; action: MyAction }
  | { kind: "myBan"; action: MyAction }
  | { kind: "myPick"; action: MyAction }
  | { kind: "waitBans"; action?: MyAction }
  | { kind: "waitPick"; cellIds: number[]; action?: MyAction }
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
  // Planning is its own short phase: tapping declares intent (a hover on my pick). The client reports my ban as in progress
  // during it, but bans are not open yet.
  if (cs.phase === "planning") {
    const pick = cs.myActions.find((a) => a.type === "pick");
    return pick ? { kind: "intent", action: pick } : { kind: "other", label: OTHER_LABEL.planning };
  }
  const mine = cs.myActions.find((a) => a.status === "inProgress");
  if (mine) return mine.type === "ban" ? { kind: "myBan", action: mine } : { kind: "myPick", action: mine };
  const other: Focus = { kind: "other", label: OTHER_LABEL[cs.phase] };
  if (cs.phase !== "banPick") return other;
  // Not my turn yet, but my pick can already hover a champion.
  const action = cs.myActions.find((a) => a.type === "pick" && a.status === "pending");
  // Nobody is active while the client reveals the bans, a few seconds in which my pick can still hover.
  if (cs.activeCellIds.length === 0) return action && cs.myActions.some((a) => a.type === "ban") ? { kind: "waitBans", action } : other;
  if (waitingOnBans(cs)) return { kind: "waitBans", ...(action && { action }) };
  return { kind: "waitPick", cellIds: cs.activeCellIds, ...(action && { action }) };
}

// The champion I have locked in, once my pick is done: the screen then moves on to the loadout (spells and runes).
export function lockedPickId(cs: SupportedChampSelect): number | null {
  const pick = cs.myActions.find((a) => a.type === "pick");
  return pick && pick.status === "completed" && pick.championId > 0 ? pick.championId : null;
}

// The League client's own value for "no ban" (it hovers and locks in -1).
export const NO_BAN_ID = -1;

export const draftModeOf = (focus: Focus): "ban" | "pick" | null =>
  focus.kind === "myBan" || focus.kind === "waitBans" ? "ban" : focus.kind === "myPick" || focus.kind === "waitPick" ? "pick" : null;

export const isMyTurn = (focus: Focus): boolean => focus.kind === "myBan" || focus.kind === "myPick";

// Tapping a champion does something: a ban hover, a pick hover, or declaring intent.
export const canSelect = (focus: Focus): boolean => isMyTurn(focus) || focus.kind === "intent" || ((focus.kind === "waitPick" || focus.kind === "waitBans") && !!focus.action);

export const phaseLabel = (focus: Focus): string =>
  focus.kind === "intent" ? "Declare intent" : focus.kind === "myBan" || focus.kind === "waitBans" ? "Ban phase" : focus.kind === "myPick" || focus.kind === "waitPick" ? "Pick phase" : focus.label;

export const listKind = (focus: Focus): "bannable" | "pickable" =>
  focus.kind === "myBan" || (focus.kind === "waitBans" && !focus.action) ? "bannable" : "pickable";

export type TurnState = "picking" | "next" | null;
export type DraftOrder = {
  picking: readonly number[];
  next: readonly number[];
  allyFirst: boolean | null;
};

// Where the draft stands in the client's turn order. Before the pick phase the first turn is the next one.
export function draftOrderOf(cs: SupportedChampSelect, focus: Focus): DraftOrder {
  const turns = cs.pickTurns;
  const first = turns[0]?.[0];
  const allyFirst = first === undefined ? null : cs.myTeam.some((p) => p.cellId === first);
  if (focus.kind === "myPick" || focus.kind === "waitPick") {
    const current = turns.findIndex((turn) => turn.some((c) => cs.activeCellIds.includes(c)));
    const picking = focus.kind === "waitPick" ? focus.cellIds : (turns[current] ?? [cs.localCellId]);
    return { picking, next: current < 0 ? [] : (turns[current + 1] ?? []), allyFirst };
  }
  const upcoming = focus.kind === "intent" || focus.kind === "myBan" || focus.kind === "waitBans";
  return { picking: [], next: upcoming ? (turns[0] ?? []) : [], allyFirst };
}

export const turnStateOf = (order: DraftOrder, cellId: number): TurnState => (order.picking.includes(cellId) ? "picking" : order.next.includes(cellId) ? "next" : null);

// "Next: Enemy 3 + Enemy 4", or null once there is no turn to come.
export function nextTurnLine(cs: SupportedChampSelect, order: DraftOrder): string | null {
  const names = order.next.flatMap((cellId) => {
    const ally = cs.myTeam.findIndex((p) => p.cellId === cellId);
    const team = ally < 0 ? cs.theirTeam : cs.myTeam;
    const i = ally < 0 ? cs.theirTeam.findIndex((p) => p.cellId === cellId) : ally;
    const player = team[i];
    return player ? [playerLabel(player, i, ally >= 0)] : [];
  });
  if (names.length === 0) return null;
  return `${order.picking.length > 0 ? "Next" : "First pick"}: ${names.join(" + ")}`;
}

// Champion ids are all below 1000, but the client's all-champions grid (the ban list) also holds ids such as 6001 that are not
// champions and that Data Dragon has nothing for. An unknown id below 1000 is kept: it is a champion newer than our data.
export const FIRST_NON_CHAMPION_ID = 1000;
export const withoutNonChampions = (ids: readonly number[], isKnown: (id: number) => boolean): number[] =>
  ids.filter((id) => id < FIRST_NON_CHAMPION_ID || isKnown(id));

export type SwapKind = "trade" | "pickOrder" | "position";
export type SwapOffer = { kind: SwapKind; swap: Swap };

const SWAP_NOUN: Record<SwapKind, string> = { trade: "champions", pickOrder: "pick order", position: "position" };

export const swapNoun = (kind: SwapKind): string => SWAP_NOUN[kind];

const offers = (cs: SupportedChampSelect): SwapOffer[] => [
  ...cs.pickOrderSwaps.map((swap) => ({ kind: "pickOrder" as const, swap })),
  ...cs.positionSwaps.map((swap) => ({ kind: "position" as const, swap })),
  ...cs.trades.map((swap) => ({ kind: "trade" as const, swap })),
];

// The client keeps pick-order swaps `available` after a teammate has locked in, so we check that neither of us has picked
// (mid-turn is fine for either side; the client rejects it itself in the last seconds). Trades and position swaps are left to the client's own state.
const canSwapOrder = (cs: SupportedChampSelect, cellId: number): boolean => {
  const mine = cs.myActions.find((a) => a.type === "pick");
  const mate = cs.myTeam.find((p) => p.cellId === cellId);
  return cs.phase !== "finalization" && mine !== undefined && mine.status !== "completed" && !!mate && !mate.pickLocked;
};

const listed = (cs: SupportedChampSelect, o: SwapOffer): boolean =>
  o.swap.state === "sent" || o.swap.state === "received" || (o.swap.state !== "invalid" && (o.kind !== "pickOrder" || canSwapOrder(cs, o.swap.cellId)));

// Every swap to show for this teammate, including ones the client has blocked while another is in flight.
export const swapsWith = (cs: SupportedChampSelect, cellId: number): SwapOffer[] => offers(cs).filter((o) => o.swap.cellId === cellId && listed(cs, o));

export type SwapDiscState = "open" | "sent" | "received" | "busy";
export type SwapDiscModel = { state: SwapDiscState; swap: Swap };

// One disc stands for all of a teammate's swaps, so the most urgent one decides how it looks.
export const swapDiscOf = (all: readonly SwapOffer[]): SwapDiscModel | null => {
  const inState = (state: Swap["state"]) => all.find((o) => o.swap.state === state);
  const found = inState("sent") ?? inState("received") ?? inState("available") ?? inState("busy");
  if (!found) return null;
  const { state } = found.swap;
  return { state: state === "sent" || state === "received" || state === "busy" ? state : "open", swap: found.swap };
};

// A teammate's offer waiting for my answer.
export const incomingSwap = (cs: SupportedChampSelect): SwapOffer | null => offers(cs).find((o) => o.swap.state === "received") ?? null;

export const findPlayer = (cs: SupportedChampSelect, cellId: number): Player | undefined =>
  [...cs.myTeam, ...cs.theirTeam].find((p) => p.cellId === cellId);

const ROLE_NAME: Record<string, string> = { top: "Top", jungle: "Jungle", middle: "Mid", bottom: "Bot", utility: "Support", fill: "Fill" };
export const roleName = (position: string): string | null => ROLE_NAME[position] ?? null;

// Champions my teammates are hovering, as "championId:position,..." so a rerender with the same hovers keeps the same string.
export function encodeHoverMarks(cs: SupportedChampSelect): string {
  return cs.myTeam
    .filter((p) => !p.isLocal && p.pickIntent > 0)
    .map((p) => `${p.pickIntent}:${p.position}`)
    .join(",");
}

export function decodeHoverMarks(key: string): ReadonlyMap<number, string> {
  const marks = new Map<number, string>();
  for (const part of key.split(",")) {
    const [id, position = ""] = part.split(":");
    if (id && !marks.has(Number(id))) marks.set(Number(id), position);
  }
  return marks;
}

// Completed bans of both teams (enemy bans only once revealed), as "id,id,..." so a rerender with the same bans keeps the same string.
export function encodeBannedIds(cs: SupportedChampSelect): string {
  return cs.bans
    .filter((b) => b.championId > 0)
    .map((b) => b.championId)
    .join(",");
}

export function decodeBannedIds(key: string): ReadonlySet<number> {
  return new Set(key === "" ? [] : key.split(",").map(Number));
}

// Names are only known for the local player, so everyone else is labelled by role (teammates) or by number (enemies).
export function playerLabel(player: Player, index: number, ally: boolean): string {
  if (player.name) return player.name;
  if (player.isLocal) return "You";
  if (ally) return roleName(player.position) ?? `Teammate ${index + 1}`;
  return `Enemy ${index + 1}`;
}

const QUEUE_NAMES: Record<number, string> = { 400: "Normal Draft", 420: "Ranked Solo/Duo", 440: "Ranked Flex", 3110: "Custom Draft" };
export const queueName = (queueId: number | null): string => (queueId === null ? "Queue" : (QUEUE_NAMES[queueId] ?? `Queue ${queueId}`));

// the modes a phone can create, plus ones it cannot create but may still find itself in
const MORE_QUEUE_NAMES: Record<number, string> = {
  ...Object.fromEntries(CREATABLE_QUEUES.map((q) => [q.queueId, q.name])),
  430: "Normal Blind",
  480: "Swiftplay",
  3100: "Custom Game",
};
// the client's own mode names, for lobbies whose queue id is not known here
const MODE_NAMES: Record<string, string> = { CLASSIC: "Summoner's Rift", ARAM: "ARAM", CHERRY: "Arena", SWIFTPLAY: "Swiftplay", KIWI: "ARAM Mayhem" };

const titleCase = (raw: string): string => raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();

export function lobbyTitle(lobby: Lobby): string {
  if (lobby.queueId !== null) {
    const known = QUEUE_NAMES[lobby.queueId] ?? MORE_QUEUE_NAMES[lobby.queueId];
    if (known) return known;
  }
  if (lobby.isCustom) return "Custom Game";
  return MODE_NAMES[lobby.gameMode] ?? (lobby.gameMode ? titleCase(lobby.gameMode) : "Lobby");
}

// Why the start button is off, or null when it is on.
export function startBlocker(lobby: Lobby): string | null {
  if (!lobby.isLeader) return "Waiting for the party leader to start.";
  if (!lobby.canStart) return `The League client can't start this ${lobby.isCustom ? "game" : "queue"} yet.`;
  return null;
}

// Assumption: the ready check runs 12 seconds. The agent only tells us how many have elapsed.
export { READY_CHECK_SECONDS };
export const readyCheckLeft = (secondsElapsed: number): number => Math.max(0, READY_CHECK_SECONDS - Math.floor(secondsElapsed));

// The first real-client run showed every phase's countdown a second ahead of the League client's, so the display is
// shortened by that much (measured only by eye so far). Only the display changes; the phase still switches when the client says so.
export const COUNTDOWN_OFFSET_MS = 1000;

export function countdownOf(cs: SupportedChampSelect): { msLeft: number; totalMs: number } {
  return { msLeft: Math.max(0, cs.msLeft - COUNTDOWN_OFFSET_MS), totalMs: Math.max(0, cs.totalMs - COUNTDOWN_OFFSET_MS) };
}

export const remainingMs = (endAt: number, now: number): number => Math.max(0, endAt - now);

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// Five ban slots per team, placed by cell so a ban never jumps between slots. Enemy bans are hidden until revealed.
// `allyHover` is a teammate's ban still being hovered (shown without the cross until it is locked in).
export function banSlots(cs: SupportedChampSelect): { ally: (number | null)[]; allyHover: (number | null)[]; enemy: (number | null)[]; mySlot: number } {
  const bySide = (team: Player[], isAlly: boolean) => {
    const cells = team.map((p) => p.cellId).sort((a, b) => a - b);
    return Array.from({ length: 5 }, (_, i) => {
      const cell = cells[i];
      const ban = cs.bans.find((b) => b.isAlly === isAlly && b.cellId === cell);
      return ban ? ban.championId : null;
    });
  };
  const ally = bySide(cs.myTeam, true);
  const allyCells = cs.myTeam.map((p) => p.cellId).sort((a, b) => a - b);
  const allyHover = ally.map((id, i) => (id === null ? cs.myTeam.find((p) => p.cellId === allyCells[i])?.banHover || null : null));
  return { ally, allyHover, enemy: bySide(cs.theirTeam, false), mySlot: allyCells.indexOf(cs.localCellId) };
}

export type RolePair = readonly [string | null, string | null];

// The pair after tapping a role in one slot. Fill is only ever first and has no second, and the same lane never sits in both slots.
export function pickRole(current: RolePair, slot: 0 | 1, role: string): RolePair {
  const [first, second] = current;
  if (slot === 0) {
    if (role === "fill") return [role, null];
    const next = second === role ? first : second;
    return [role, next === "fill" ? null : next];
  }
  return first === "fill" || role === "fill" || role === first ? current : [first, role];
}

export const ROLES = ["top", "jungle", "middle", "bottom", "utility", "fill"] as const;
export const SECONDARY_ROLES = ROLES.filter((r) => r !== "fill");

export const memberName = (member: LobbyMember, index: number): string => member.name ?? (member.isLocal ? "You" : `Player ${index + 1}`);

const listNames = (names: string[]): string => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

// What the party's roles still get wrong: someone has not chosen, or two members hold the same pair in either order.
export function roleIssues(lobby: Lobby): { messages: string[]; clashing: ReadonlySet<number> } {
  const people = lobby.members.map((m, i) => ({ positions: m.positions, label: m.isLocal ? "You" : memberName(m, i), index: i }));
  const missing = people.filter(({ positions }) => positions && positions[0] !== "fill" && (!positions[0] || (!lobby.isCustom && !positions[1])));
  const messages = missing.length ? [`${listNames(missing.map((p) => p.label))} still ${missing.length > 1 || missing[0]?.label === "You" ? "need" : "needs"} to pick ${lobby.isCustom ? "a role" : "roles"}.`] : [];
  const clashing = new Set<number>();
  people.forEach((a, i) => {
    const [first, second] = a.positions ?? [null, null];
    if (!first || !second || first === "fill") return;
    for (const b of people.slice(i + 1)) {
      const other = b.positions;
      if (!other || !((other[0] === first && other[1] === second) || (other[0] === second && other[1] === first))) continue;
      clashing.add(a.index).add(b.index);
      messages.push(`${a.label} and ${b.label} both picked ${roleName(first)} + ${roleName(second)}.`);
    }
  });
  return { messages, clashing };
}

const QUEUE_GROUPS: readonly { group: QueueGroup; title: string }[] = [
  { group: "sr", title: "Summoner's Rift" },
  { group: "aram", title: "ARAM" },
  { group: "arena", title: "Arena" },
];

// The creatable modes the client has enabled, in sections; a section with nothing enabled is left out.
export function queueSections(enabled: readonly number[]): { title: string; queues: { queueId: number; name: string }[] }[] {
  return QUEUE_GROUPS.map(({ group, title }) => ({
    title,
    queues: CREATABLE_QUEUES.filter((q) => q.group === group && enabled.includes(q.queueId)).map(({ queueId, name }) => ({ queueId, name })),
  })).filter((section) => section.queues.length > 0);
}
