import { RIOT_DISCLAIMER } from "@mental-illness/protocol";

export function Disclaimer() {
  return (
    <details className="about dim">
      <summary>Not endorsed by Riot Games</summary>
      <p>{RIOT_DISCLAIMER}</p>
    </details>
  );
}
