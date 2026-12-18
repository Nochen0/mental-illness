import Svg, { Circle } from "react-native-svg";
import { colors } from "../theme/tokens";

type Props = { size: number; stroke: number; progress: number; color?: string };

// A circular progress track. progress is 0 to 1 and is clamped.
export function Ring({ size, stroke, progress, color = colors.accent }: Props) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.min(1, Math.max(0, progress));
  return (
    <Svg width={size} height={size} style={{ transform: [{ rotate: "-90deg" }] }}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.12)" strokeWidth={stroke} fill="none" />
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} strokeLinecap="round" fill="none" strokeDasharray={c} strokeDashoffset={c * (1 - p)} />
    </Svg>
  );
}
