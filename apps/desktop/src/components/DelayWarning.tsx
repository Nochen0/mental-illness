import { AUTO_ACCEPT_SAFETY_SECONDS } from "@mental-illness/protocol";

type Props = { onCancel: () => void; onAccept: () => void };

export function DelayWarning({ onCancel, onAccept }: Props) {
  return (
    <div className="warn">
      <b>Experimental, not recommended</b>
      <p>
        Your PC only sees the League client's copy of the ready-check timer, which can run late. A late accept counts as a missed ready check and
        can get you a queue lockout. At least {AUTO_ACCEPT_SAFETY_SECONDS}s are left as a margin, but that guarantees nothing.
      </p>
      <div className="actions">
        <button onClick={onCancel}>Cancel</button>
        <button onClick={onAccept}>I understand</button>
      </div>
    </div>
  );
}
