import Svg, { Path } from "react-native-svg";

type Props = { size: number; color: string; glow: number };

const TRIANGLE = "M12 3.5 22 20.5H2Z";
// react-native-svg has no blur on Android, so the glow is wide, faint strokes stacked under the outline
const GLOW_WIDTHS = [12, 8, 5] as const;
const PAD = 6;

export function WarningIcon({ size, color, glow }: Props) {
  const box = 24 + PAD * 2;
  const outer = (size * box) / 24;
  return (
    <Svg width={outer} height={outer} viewBox={`${-PAD} ${-PAD} ${box} ${box}`} fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round">
      {GLOW_WIDTHS.map((width) => (
        <Path key={width} d={TRIANGLE} strokeWidth={width} strokeOpacity={glow} />
      ))}
      <Path d={TRIANGLE} strokeWidth={2} />
      <Path d="M12 10v4.5M12 17.5v.01" strokeWidth={2} />
    </Svg>
  );
}
