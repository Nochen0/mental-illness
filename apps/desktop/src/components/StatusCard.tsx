import type { Phase } from "@mental-illness/protocol";
import type { AgentStatus } from "../agentApi";

const PHASES: Partial<Record<Phase, string>> = {
  None: "Not in a lobby",
  Lobby: "In lobby",
  Matchmaking: "In queue",
  ReadyCheck: "Match found",
  ChampSelect: "Champ select",
  GameStart: "Game starting",
  InProgress: "In game",
  Reconnect: "In game",
  WaitingForStats: "Game over",
  PreEndOfGame: "Game over",
  EndOfGame: "Game over",
};

type Props = Pick<AgentStatus, "lcu" | "phase">;

export function StatusCard({ lcu, phase }: Props) {
  const connected = lcu === "connected";
  return (
    <div className="card row">
      <i className={connected ? "dot" : "dot wait"} />
      <div className="grow">
        <b>{connected ? "Connected to League" : "Waiting for League"}</b>
        <div className="dim">{connected ? (PHASES[phase] ?? phase) : "Open the League client. This connects by itself."}</div>
      </div>
    </div>
  );
}
