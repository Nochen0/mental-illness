import { AUTO_ACCEPT_SAFETY_SECONDS } from "@mental-illness/protocol";

// same wording as the phone app's AutoAcceptSection
export function DelayRisks() {
  return (
    <>
      <b>Experimental, not recommended</b>
      <p>
        Riot's servers enforce the ready-check deadline. Your PC only sees the League client's copy of that timer. That copy counts in whole
        seconds, runs behind the server by your network delay, and can stall while the PC is busy or waking up. After that, the accept still has
        to travel to Riot.
      </p>
      <p>
        A late accept counts as a missed ready check. You're removed from the queue, and repeated misses can get you a queue lockout. The delay
        is capped so at least {AUTO_ACCEPT_SAFETY_SECONDS}s remain, but that can't guarantee your accept arrives in time. Use Instant if you only
        want hands-free accepting.
      </p>
    </>
  );
}

type Props = { onCancel: () => void; onAccept: () => void };

// brings its buttons into view when it opens below the fold
const reveal = (el: HTMLDivElement | null) => el?.scrollIntoView({ block: "nearest" });

export function DelayWarning({ onCancel, onAccept }: Props) {
  return (
    <div className="warn" ref={reveal}>
      <DelayRisks />
      <div className="actions">
        <button onClick={onCancel}>Cancel</button>
        <button onClick={onAccept}>I understand</button>
      </div>
    </div>
  );
}
