import type { AgentStatus } from "../agentApi";
import { usePairing } from "../hooks/usePairing";
import { AddressSelect } from "./AddressSelect";
import { Countdown } from "./Countdown";
import { CopyCodeButton } from "./CopyCodeButton";

type Props = { status: AgentStatus["pairing"]; onCancel?: () => void };

export function PairingCard({ status, onCancel }: Props) {
  const { pairing, stale, error, renew } = usePairing(status);

  return (
    <section>
      <p className="label">Pair a phone</p>
      <div className="card pair">
        {pairing && !stale && (
          <>
            <img className="qr" alt="Pairing QR code" src={`data:image/svg+xml;utf8,${encodeURIComponent(pairing.qrSvg)}`} />
            <div>Scan with the app on your phone</div>
            <div className="dim">
              Works once · <Countdown until={pairing.expiresAt} />
            </div>
            {pairing.addresses.length > 1 && <AddressSelect addresses={pairing.addresses} value={pairing.url} onChange={renew} />}
          </>
        )}
        {stale && (
          <>
            <p>A newer pairing code was opened elsewhere.</p>
            <button onClick={() => renew()}>Show a new code</button>
          </>
        )}
        {error && <p className="error">{error}</p>}
        <div className="actions">
          {pairing && !stale && <CopyCodeButton key={pairing.expiresAt} code={JSON.stringify(pairing.payload)} />}
          {onCancel && (
            <button className="link" onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
