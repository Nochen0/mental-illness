import { READY_CHECK_SECONDS } from "@mental-illness/protocol";
import { CREATABLE_QUEUES, rankedQueue, type QueueGroup } from "@mental-illness/protocol";
import type { Invite, Lobby, LobbyMember, MyAction, Player, SupportedChampSelect, Swap } from "@mental-illness/protocol";

export type Focus =
  | { kind: "intent"; action: MyAction }
  | { kind: "myBan"; action: MyAction }
  | { kind: "myPick"; action: MyAction }
  | { kind: "waitBans"; action?: MyAction }
  // the client is showing both teams' bans; no turn is open, but my pick can still hover
  | { kind: "banReveal"; action: MyAction; line: string }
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

// Who opens the pick phase; agents that predate the draft order don't say.
function firstPickLine(cs: SupportedChampSelect): string {
  const first = cs.pickTurns[0] ?? [];
  if (first.includes(cs.localCellId)) return "You pick first";
  const names = [cs.myTeam, cs.theirTeam].flatMap((team) => team.flatMap((p, i) => (first.includes(p.cellId) ? [playerLabel(p, i, team === cs.myTeam)] : [])));
  return names.length === 0 ? "Picks start soon" : `${listNames(names)} ${names.length > 1 ? "pick" : "picks"} first`;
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
  // Nobody is active only while the client reveals the bans.
  if (cs.activeCellIds.length === 0) return action && cs.myActions.some((a) => a.type === "ban") ? { kind: "banReveal", action, line: firstPickLine(cs) } : other;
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
  focus.kind === "myBan" || focus.kind === "waitBans" || focus.kind === "banReveal" ? "ban" : focus.kind === "myPick" ? "pick" : null;

export const isMyTurn = (focus: Focus): boolean => focus.kind === "myBan" || focus.kind === "myPick";

// Tapping a champion does something: a ban hover, a pick hover, or declaring intent.
export const canSelect = (focus: Focus): boolean => isMyTurn(focus) || focus.kind === "intent" || focus.kind === "banReveal" || ((focus.kind === "waitPick" || focus.kind === "waitBans") && !!focus.action);

export const phaseLabel = (focus: Focus): string =>
  focus.kind === "intent" ? "Declare intent" : focus.kind === "myBan" || focus.kind === "waitBans" ? "Ban phase" : focus.kind === "banReveal" ? "Ban reveal" : focus.kind === "myPick" || focus.kind === "waitPick" ? "Pick phase" : focus.label;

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
    // the active cells and not the whole turn: in a pair, one player can lock in before the other.
    // Older agents send my action before the active cells, which then still hold the previous turn.
    const picking = focus.kind === "waitPick" ? focus.cellIds : cs.activeCellIds.includes(cs.localCellId) ? cs.activeCellIds : [cs.localCellId];
    const current = turns.findIndex((turn) => turn.some((c) => picking.includes(c)));
    return { picking, next: current < 0 ? [] : (turns[current + 1] ?? []), allyFirst };
  }
  const upcoming = focus.kind === "intent" || focus.kind === "myBan" || focus.kind === "waitBans" || focus.kind === "banReveal";
  return { picking: [], next: upcoming ? (turns[0] ?? []) : [], allyFirst };
}

export const turnStateOf = (order: DraftOrder, cellId: number): TurnState => (order.picking.includes(cellId) ? "picking" : order.next.includes(cellId) ? "next" : null);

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

export function lobbyTitle(lobby: Pick<Lobby, "queueId" | "gameMode" | "isCustom">): string {
  if (lobby.queueId !== null) {
    const known = QUEUE_NAMES[lobby.queueId] ?? MORE_QUEUE_NAMES[lobby.queueId];
    if (known) return known;
  }
  if (lobby.isCustom) return "Custom Game";
  return MODE_NAMES[lobby.gameMode] ?? (lobby.gameMode ? titleCase(lobby.gameMode) : "Lobby");
}

const MAP_TAGS: Record<number, string> = { 11: "SR", 12: "HA" };

// The way the client words it, e.g. "1/5 Ranked Flex (SR)".
export function inviteSummary(invite: Invite): string {
  const tag = invite.mapId === null ? undefined : MAP_TAGS[invite.mapId];
  const mode = lobbyTitle({ ...invite, isCustom: false });
  return `${invite.party ? `${invite.party.size}/${invite.party.max} ` : ""}${mode}${tag ? ` (${tag})` : ""}`;
}

export type InvitePosition = { id: string; index: number };

// Stays on the invite being looked at while others come and go; once that one is gone, its place goes to the next.
export function inviteIndex(invites: readonly Invite[], at: InvitePosition | null): number {
  const found = invites.findIndex((i) => i.id === at?.id);
  return found >= 0 ? found : Math.max(0, Math.min(at?.index ?? 0, invites.length - 1));
}

export const RANK_GAP_MESSAGE = "Rank difference too large to queue together.";

// Why the start button is off, or null when it is on.
export function startBlocker(lobby: Lobby): string | null {
  if (lobby.rankGapTooLarge) return RANK_GAP_MESSAGE;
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

// The client runs the reveal and the first pick on one timer (31.4 s, of which 25 s are the pick). The reveal took 6.4 s
// in both recorded ranked drafts; the client does not send its length.
export const BAN_REVEAL_MS = 6400;

export function countdownOf(cs: SupportedChampSelect, focus: Focus): { msLeft: number; totalMs: number } {
  if (focus.kind === "banReveal") {
    const pickMs = Math.max(0, cs.totalMs - BAN_REVEAL_MS);
    return { msLeft: Math.max(0, cs.msLeft - pickMs - COUNTDOWN_OFFSET_MS), totalMs: Math.max(0, cs.totalMs - pickMs - COUNTDOWN_OFFSET_MS) };
  }
  return { msLeft: Math.max(0, cs.msLeft - COUNTDOWN_OFFSET_MS), totalMs: Math.max(0, cs.totalMs - COUNTDOWN_OFFSET_MS) };
}

export const remainingMs = (endAt: number, now: number): number => Math.max(0, endAt - now);

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// My ban while it can still change. The client reports it as in progress during planning too, before bans are open.
export const openBan = (cs: SupportedChampSelect): MyAction | undefined =>
  cs.phase === "planning" ? undefined : cs.myActions.find((a) => a.type === "ban" && a.status === "inProgress");

// Five ban slots per team, placed by cell so a ban never jumps between slots. Enemy bans are hidden until revealed.
// `allyHover` is a ban still being hovered. Mine comes from my own action: agents leave it off my player.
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
  const mine = openBan(cs)?.championId;
  const hoverOf = (cell: number | undefined) => (cell === cs.localCellId ? mine : cs.myTeam.find((p) => p.cellId === cell)?.banHover) || null;
  const allyHover = ally.map((id, i) => (id === null ? hoverOf(allyCells[i]) : null));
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

export const leaderFirst = (lobby: Lobby): Lobby => ({
  ...lobby,
  members: [...lobby.members.filter((m) => m.isLeader), ...lobby.members.filter((m) => !m.isLeader)],
});

export function lobbyInfo(lobby: Lobby): string {
  const parts = [`${lobby.members.length}/${lobby.maxMembers} players`];
  if (!lobby.draft) parts.push("Champ select on PC");
  if (lobby.isCustom) parts.push("Custom");
  return parts.join(" · ");
}

const DIVISIONS = [null, "I", "II", "III", "IV"] as const;

// A member's rank in the lobby's own queue; null when that queue has no ranks. A dash means unknown, which is not the same as unranked.
export function memberRank(member: LobbyMember, queueId: number | null): string | null {
  const queue = rankedQueue(queueId);
  if (!queue) return null;
  if (!member.ranks) return "–";
  const rank = member.ranks[queue];
  if (!rank) return "Unranked";
  const division = DIVISIONS[rank.division ?? 0];
  return `${titleCase(rank.tier)}${division ? ` ${division}` : ""}`;
}

const listNames = (names: string[]): string => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

export type RoleClash = { names: string; roles: string };
export type RoleIssues = { missing: string[]; clashes: RoleClash[]; summary: string | null; clashing: ReadonlySet<number> };

function roleSummary(missing: readonly string[], clashes: number, isCustom: boolean): string | null {
  const noun = isCustom ? "a role" : "roles";
  const others = missing.length - 1;
  const parts: string[] = [];
  if (missing.includes("You")) parts.push(others ? `You and ${others} other${others > 1 ? "s" : ""} need ${noun}` : `You need ${noun}`);
  else if (missing.length) parts.push(missing.length > 1 ? `${missing.length} players need ${noun}` : `1 player needs ${noun}`);
  if (clashes) parts.push(`${clashes} role clash${clashes > 1 ? "es" : ""}`);
  return parts.length ? parts.join(" · ") : null;
}

// What the party's roles still get wrong: someone has not chosen, or two members hold the same pair in either order.
export function roleIssues(lobby: Lobby): RoleIssues {
  const people = lobby.members.map((m, i) => ({ positions: m.positions, label: m.isLocal ? "You" : memberName(m, i), index: i }));
  const missing = people.filter(({ positions }) => positions && positions[0] !== "fill" && (!positions[0] || (!lobby.isCustom && !positions[1]))).map((p) => p.label);
  const clashes: RoleClash[] = [];
  const clashing = new Set<number>();
  people.forEach((a, i) => {
    const [first, second] = a.positions ?? [null, null];
    if (!first || !second || first === "fill") return;
    for (const b of people.slice(i + 1)) {
      const other = b.positions;
      if (!other || !((other[0] === first && other[1] === second) || (other[0] === second && other[1] === first))) continue;
      clashing.add(a.index).add(b.index);
      clashes.push({ names: `${a.label} and ${b.label}`, roles: `${roleName(first)} + ${roleName(second)}` });
    }
  });
  return { missing, clashes, summary: roleSummary(missing, clashes.length, lobby.isCustom), clashing };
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
