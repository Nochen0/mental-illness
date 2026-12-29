import { getVersion } from "@tauri-apps/api/app";
import { useEffect, useState } from "react";

export function AppVersion({ protocol }: { protocol: number | undefined }) {
  const [version, setVersion] = useState<string | null>(null);

  useEffect(() => {
    void getVersion().then(setVersion);
  }, []);

  // selectable, unlike the rest of the window, so it can be copied into a bug report
  return version && <div className="version">Version {version}{protocol === undefined ? null : ` · Protocol ${protocol}`}</div>;
}
