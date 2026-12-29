import { invoke } from "@tauri-apps/api/core";
import { useEffect, useState } from "react";

const CHECK_MS = 60 * 60 * 1000;

export function useUpdate() {
  const [version, setVersion] = useState<string | null>(null);
  const [installing, setInstalling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // a failed check stays silent: being offline is normal, and the next one retries
    const check = () => invoke<string | null>("check_update").then(setVersion, () => {});
    void check();
    const timer = setInterval(check, CHECK_MS);
    return () => clearInterval(timer);
  }, []);

  const install = async () => {
    setInstalling(true);
    setError(null);
    try {
      await invoke("install_update");
    } catch (err) {
      setError(String(err));
    } finally {
      setInstalling(false);
    }
  };

  return { version, installing, error, install };
}
