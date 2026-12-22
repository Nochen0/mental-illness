import { SWAP_TIMEOUT_MS } from "@mental-illness/protocol";
import { Ring } from "../components/Ring";
import { useTimeLeft } from "../hooks/useTimeLeft";

type Props = { endAt: number; size: number; color: string };

export function SwapRing({ endAt, size, color }: Props) {
  const left = useTimeLeft(endAt);
  return <Ring size={size} stroke={2.5} progress={left / SWAP_TIMEOUT_MS} color={color} />;
}
