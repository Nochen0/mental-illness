import { useAutostart } from "../hooks/useAutostart";

export function StartupCard() {
  const { enabled, error, toggle } = useAutostart();
  return (
    <div className="card">
      <div className="row">
        <div className="grow">
          <b>Start with Windows</b>
          <div className="dim">Starts in the tray. Closing this window keeps it running.</div>
        </div>
        <button className="switch" role="switch" aria-label="Start with Windows" aria-checked={enabled ?? false} disabled={enabled === null} onClick={toggle} />
      </div>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
