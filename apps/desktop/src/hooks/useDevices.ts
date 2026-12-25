import { useCallback, useEffect, useState } from "react";
import { agentCall, type Device } from "../agentApi";

export function useDevices(count: number, refresh: () => Promise<void>) {
  const [devices, setDevices] = useState<Device[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    agentCall<{ devices: Device[] }>("GET", "/devices").then(
      (body) => setDevices(body.devices),
      (err) => setError(String(err)),
    );
  }, [count]);

  const remove = useCallback(
    async (deviceId: string) => {
      try {
        await agentCall("DELETE", `/devices/${encodeURIComponent(deviceId)}`);
        setError(null);
      } catch (err) {
        setError(String(err));
      }
      await refresh();
    },
    [refresh],
  );

  return { devices, error, remove };
}
