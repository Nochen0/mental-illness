import { invoke } from "@tauri-apps/api/core";
import { useEffect, useState } from "react";

const read = () => invoke<boolean>("autostart_enabled");

export function useAutostart() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    read().then(setEnabled, (err) => setError(String(err)));
  }, []);

  const toggle = async () => {
    try {
      await invoke("set_autostart", { enabled: !enabled });
      setEnabled(await read());
      setError(null);
    } catch (err) {
      setError(String(err));
    }
  };

  return { enabled, error, toggle };
}
