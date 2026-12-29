import { useUpdate } from "../hooks/useUpdate";
import { UpdateSummary } from "./UpdateSummary";

export function UpdateCard() {
  const { offer, installing, error, install } = useUpdate();
  if (!offer) return null;
  return (
    <div className="card">
      <div className="row">
        <div className="grow">
          <b>Version {offer.version} is available</b>
          <div className="dim">{installing ? "The app restarts by itself." : "Restarts the app. Update your phone too."}</div>
        </div>
        <button className="primary" disabled={installing} onClick={install}>
          {installing ? "Updating…" : "Update"}
        </button>
      </div>
      {offer.notes && <UpdateSummary version={offer.version} notes={offer.notes} date={offer.date} />}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
