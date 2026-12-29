import { AgentDown } from "./components/AgentDown";
import { AppVersion } from "./components/AppVersion";
import { AutoAcceptCard } from "./components/AutoAcceptCard";
import { Disclaimer } from "./components/Disclaimer";
import { PairingCard } from "./components/PairingCard";
import { PhonesSection } from "./components/PhonesSection";
import { StartupCard } from "./components/StartupCard";
import { StatusCard } from "./components/StatusCard";
import { UpdateCard } from "./components/UpdateCard";
import { useAgent } from "./hooks/useAgent";

export function App() {
  const { agent, refresh } = useAgent();

  return (
    <>
      <main>
        <UpdateCard />
        {agent.kind === "starting" && <div className="card dim">Starting the agent…</div>}
        {agent.kind === "down" && <AgentDown error={agent.error} />}
        {agent.kind === "up" && (
          <>
            <StatusCard lcu={agent.status.lcu} phase={agent.status.phase} />
            {agent.status.deviceCount === 0 ? (
              <PairingCard status={agent.status.pairing} />
            ) : (
              <>
                <PhonesSection count={agent.status.deviceCount} pairing={agent.status.pairing} refresh={refresh} />
                <AutoAcceptCard prefs={agent.status.prefs} refresh={refresh} />
              </>
            )}
          </>
        )}
        <StartupCard />
      </main>
      <footer>
        {/* the running agent's own number: in dev the window can be newer than the agent */}
        <AppVersion protocol={agent.kind === "up" ? agent.status.protocol : undefined} />
        <Disclaimer />
      </footer>
    </>
  );
}
