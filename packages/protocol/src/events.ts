import { z } from "zod";
import { PcPrefsState } from "./prefs";
import { AgentState, Ban, ChampSelect, ChampSelectPhase, Invite, Lobby, MyAction, Phase, Player, ReadyCheck, Swap } from "./state";

export const StateEvent = z.discriminatedUnion("name", [
  z.object({ name: z.literal("lcu"), lcu: AgentState.shape.lcu }),
  z.object({ name: z.literal("phase"), phase: Phase }),
  z.object({ name: z.literal("game"), game: AgentState.shape.game }),
  z.object({ name: z.literal("queue"), queueId: z.number().int().nullable() }),
  z.object({ name: z.literal("readyCheck"), readyCheck: ReadyCheck.nullable() }),
  // full replacement: the lobby is small and changes rarely
  z.object({ name: z.literal("lobby"), lobby: Lobby.nullable() }),
  z.object({ name: z.literal("invites"), invites: z.array(Invite) }),
  // full replacement: champ select started, ended, or changed structurally
  z.object({ name: z.literal("champSelect"), champSelect: ChampSelect.nullable() }),
  z.object({ name: z.literal("timer"), phase: ChampSelectPhase, msLeft: z.number(), totalMs: z.number() }),
  z.object({ name: z.literal("player"), side: z.enum(["my", "their"]), player: Player }),
  z.object({ name: z.literal("myActions"), myActions: z.array(MyAction) }),
  z.object({ name: z.literal("activeCells"), activeCellIds: z.array(z.number().int()) }),
  z.object({ name: z.literal("bansAdded"), bans: z.array(Ban) }),
  z.object({ name: z.literal("pickTurns"), pickTurns: z.array(z.array(z.number().int())) }),
  // full replacement of the swap lists: each holds at most four small entries each
  z.object({ name: z.literal("swaps"), trades: z.array(Swap), pickOrderSwaps: z.array(Swap), positionSwaps: z.array(Swap).default([]) }),
  z.object({ name: z.literal("unavailable"), championIds: z.array(z.number().int()) }),
  z.object({ name: z.literal("prefs"), prefs: PcPrefsState }),
  z.object({ name: z.literal("autoAccept"), at: z.number().nullable() }),
]);

// events a protocol 1 phone would fail to parse
export const V2_EVENTS: ReadonlySet<StateEvent["name"]> = new Set(["prefs", "autoAccept"]);
// likewise for protocol 2
export const V3_EVENTS: ReadonlySet<StateEvent["name"]> = new Set(["game"]);
// and for protocol 3
export const V4_EVENTS: ReadonlySet<StateEvent["name"]> = new Set(["invites"]);
export type StateEvent = z.infer<typeof StateEvent>;
