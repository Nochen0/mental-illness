import { useState } from "react";
import { agentCall, type AgentStatus } from "../agentApi";
import { useDevices } from "../hooks/useDevices";
import { DeviceRow } from "./DeviceRow";
import { PairingCard } from "./PairingCard";

type Props = { count: number; pairing: AgentStatus["pairing"]; refresh: () => Promise<void> };

export function PhonesSection({ count, pairing, refresh }: Props) {
  const { devices, error, remove } = useDevices(count, refresh);
  // the phone count when "pair another" was pressed; a higher one means it worked
  const [addingFrom, setAddingFrom] = useState<number | null>(null);
  if (addingFrom !== null && count > addingFrom) setAddingFrom(null);

  if (addingFrom !== null) {
    const cancel = () => {
      setAddingFrom(null);
      void agentCall("DELETE", "/pairing").then(refresh);
    };
    return <PairingCard status={pairing} onCancel={cancel} />;
  }

  return (
    <section>
      <p className="label">Phones</p>
      <div className="card">
        {devices.map((device) => (
          <DeviceRow key={device.deviceId} device={device} onRemove={remove} />
        ))}
        <button className="wide" onClick={() => setAddingFrom(count)}>
          Pair another phone
        </button>
        {error && <p className="error">{error}</p>}
      </div>
    </section>
  );
}
