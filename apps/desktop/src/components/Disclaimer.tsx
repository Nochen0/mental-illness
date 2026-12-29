import { RIOT_DISCLAIMER } from "@mental-illness/protocol";
import { InfoButton } from "./InfoButton";

export function Disclaimer() {
  return <InfoButton label="Legal notice">{RIOT_DISCLAIMER}</InfoButton>;
}
