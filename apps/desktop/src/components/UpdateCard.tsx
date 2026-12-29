import { useUpdate } from "../hooks/useUpdate";

export function UpdateCard() {
  const { version, installing, error, install } = useUpdate();
  if (!version) return null;
  return (
    <div className="card">
      <div className="row">
        <div className="grow">
          <b>Version {version} is available</b>
          <div className="dim">{installing ? "The app restarts by itself." : "Restarts the app. Update your phone too."}</div>
        </div>
        <button className="primary" disabled={installing} onClick={install}>
          {installing ? "Updating…" : "Update"}
        </button>
      </div>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
