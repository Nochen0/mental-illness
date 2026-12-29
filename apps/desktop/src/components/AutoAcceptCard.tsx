import { AUTO_ACCEPT_MAX_DELAY, type AutoAcceptMode, type AutoAcceptPrefs, type PcPrefsState } from "@mental-illness/protocol";
import { useState } from "react";
import { useAutoAccept } from "../hooks/useAutoAccept";
import { DelayRisks, DelayWarning } from "./DelayWarning";
import { InfoButton } from "./InfoButton";

const MODES: readonly { value: AutoAcceptMode; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "instant", label: "Instant" },
  { value: "delayed", label: "Delayed" },
];

const describe = ({ mode, delaySeconds }: AutoAcceptPrefs, shown: AutoAcceptMode) => {
  if (shown === "instant") return "Accepts as soon as a match is found, even when you're away.";
  if (shown === "delayed") return `Experimental. Accepts when the ready-check timer reaches ${delaySeconds}s.`;
  return "You answer ready checks yourself.";
};

type Props = { prefs: PcPrefsState; refresh: () => Promise<void> };

export function AutoAcceptCard({ prefs, refresh }: Props) {
  const { auto, error, update } = useAutoAccept(prefs, refresh);
  const [confirming, setConfirming] = useState(false);
  const shown = confirming ? "delayed" : auto.mode;

  const choose = (mode: AutoAcceptMode) => {
    const needsWarning = mode === "delayed" && !auto.delayedAcknowledged;
    setConfirming(needsWarning);
    if (!needsWarning) void update({ mode });
  };

  return (
    <section>
      <p className="label">Auto-accept</p>
      <div className="card">
        <div className="seg">
          {MODES.map((m) => (
            <button key={m.value} className={shown === m.value ? "on" : undefined} onClick={() => choose(m.value)}>
              {m.label}
            </button>
          ))}
        </div>
        <div className="dim">{describe(auto, shown)}</div>
        {confirming && (
          <DelayWarning
            onCancel={() => setConfirming(false)}
            onAccept={() => {
              setConfirming(false);
              void update({ mode: "delayed", delayedAcknowledged: true });
            }}
          />
        )}
        {shown === "delayed" && !confirming && (
          <div className="delay row">
            <div className="grow row dim">
              Accept after
              <InfoButton label="About delayed accept" warn>
                <DelayRisks />
              </InfoButton>
            </div>
            <button aria-label="Less delay" disabled={auto.delaySeconds <= 1} onClick={() => update({ delaySeconds: auto.delaySeconds - 1 })}>
              −
            </button>
            <b>{auto.delaySeconds}s</b>
            <button aria-label="More delay" disabled={auto.delaySeconds >= AUTO_ACCEPT_MAX_DELAY} onClick={() => update({ delaySeconds: auto.delaySeconds + 1 })}>
              +
            </button>
          </div>
        )}
        {error && <p className="error">{error}</p>}
      </div>
    </section>
  );
}
