import { useState } from "react";
import type { Device } from "../agentApi";

type Props = { device: Device; onRemove: (deviceId: string) => void };

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

export function DeviceRow({ device, onRemove }: Props) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="row">
      <div className="grow">
        <b>{device.name}</b>
        <div className="dim">Paired {day(device.createdAt)}</div>
      </div>
      <button
        className={confirming ? "primary" : undefined}
        onClick={() => (confirming ? onRemove(device.deviceId) : setConfirming(true))}
        onBlur={() => setConfirming(false)}
      >
        {confirming ? "Confirm" : "Remove"}
      </button>
    </div>
  );
}
