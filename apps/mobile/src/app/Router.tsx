import { isPostGame, type Phase } from "@mental-illness/protocol";
import { session } from "./services";
import { AppVersion } from "../components/AppVersion";
import { Button } from "../components/Button";
import { CreateLobbyButton } from "../components/CreateLobbyButton";
import { InviteStrip } from "../components/InviteStrip";
import { PcLink } from "../components/PcLink";
import { ChampSelectView } from "../champSelect/ChampSelectView";
import { useSessionSelector } from "../hooks/useSessionSelector";
import { IdleScreen } from "../screens/IdleScreen";
import { LobbyScreen } from "../screens/LobbyScreen";
import { MessageScreen } from "../screens/MessageScreen";
import { PairErrorScreen } from "../screens/PairErrorScreen";
import { PairScreen } from "../screens/PairScreen";
import { QueueScreen } from "../screens/QueueScreen";
import { ReadyCheckScreen } from "../screens/ReadyCheckScreen";

// The agent forgot this phone: drop that entry and go straight to scanning a new code for it.
async function rePair(id: string | null): Promise<void> {
  if (id) await session.remove(id, { reconnect: false });
  session.startAdding();
}

const IDLE_COPY: Partial<Record<Phase, { title: string; subtitle: string }>> = {
  Lobby: { title: "In the lobby", subtitle: "Waiting for the League client." },
  GameStart: { title: "Game starting", subtitle: "Loading into the match." },
  InProgress: { title: "In game", subtitle: "Back here when it's over." },
  Reconnect: { title: "In game", subtitle: "Reconnect from the League client." },
};

// Which screen to show is decided by the connection and the agent's phase; there is no navigation stack.
export function Router() {
  const status = useSessionSelector((s) => s.status);
  const phase = useSessionSelector((s) => s.state.phase);
  const activeId = useSessionSelector((s) => s.activeId);
  const champSelect = useSessionSelector((s) => s.state.champSelect);
  const lcu = useSessionSelector((s) => s.state.lcu);
  const hasLobby = useSessionSelector((s) => s.state.lobby !== null);
  const loading = useSessionSelector((s) => s.state.game === "loading");

  switch (status.kind) {
    case "starting":
      return <MessageScreen title="Mental Illness" busy />;
    case "pairing":
      return <MessageScreen title="Pairing…" busy />;
    case "unpaired":
      return status.pairError ? <PairErrorScreen kind={status.pairError} /> : <PairScreen />;
    case "rejected":
      if (status.reason === "badVersion") {
        return status.outdated === "agent" ? (
          <MessageScreen title="Update the desktop app" body="The desktop app on your PC is too old for this version of the phone app.">
            <AppVersion />
          </MessageScreen>
        ) : (
          <MessageScreen title="Update the phone app" body="This version is too old for the desktop app on your PC.">
            <AppVersion />
          </MessageScreen>
        );
      }
      return (
        <MessageScreen title="Phone removed" body="Your PC no longer recognises this phone. Pair again to continue.">
          <Button label="Pair again" onPress={() => void rePair(status.kind === "rejected" ? activeId : null)} />
          <PcLink />
        </MessageScreen>
      );
    case "connecting":
    case "offline":
      return <MessageScreen title={status.kind === "offline" ? "Looking for your PC" : "Connecting"} body="Make sure the Desktop App is running." busy />;
    case "connected":
      break;
  }

  if ((phase === "Lobby" || phase === "Matchmaking") && hasLobby) return <LobbyScreen />;
  if (phase === "Matchmaking") return <QueueScreen />;
  if (phase === "ReadyCheck") return <ReadyCheckScreen />;
  if (phase === "ChampSelect" && champSelect) {
    return champSelect.supported ? (
      <ChampSelectView cs={champSelect} />
    ) : (
      <MessageScreen title="Champ select" body="This game mode isn't supported yet. Only draft queues work for now. Use the League client on your PC." />
    );
  }
  if (phase === "None" && lcu === "disconnected") {
    return <IdleScreen title="Open the League client" subtitle="Start League on your PC, then create a lobby from here." />;
  }
  if (phase === "None" || isPostGame(phase)) {
    return (
      <>
        <InviteStrip />
        <IdleScreen title="Ready when you are" subtitle="Create a lobby to get started.">
          <CreateLobbyButton label="Create lobby" />
        </IdleScreen>
      </>
    );
  }
  if (phase === "InProgress" && loading) return <IdleScreen title="Loading" subtitle="Waiting for the match to start." />;
  const copy = IDLE_COPY[phase] ?? { title: "Please wait", subtitle: "Waiting for the League client." };
  return <IdleScreen title={copy.title} subtitle={copy.subtitle} />;
}
