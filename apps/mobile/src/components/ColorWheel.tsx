import Svg, { Circle } from "react-native-svg";

const HUES = ["#d33528", "#dfc117", "#2da130", "#2756ce", "#9c68d7"];
const SIZE = 20;
const STROKE = 2.5;
const RADIUS = (SIZE - STROKE) / 2;
const AROUND = 2 * Math.PI * RADIUS;
const ARC = AROUND / HUES.length;

// A ring of hues, to say there are other colours to pick.
export function ColorWheel() {
  return (
    <Svg width={SIZE} height={SIZE}>
      {HUES.map((hue, i) => (
        <Circle key={hue} cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke={hue} strokeWidth={STROKE} strokeDasharray={[ARC, AROUND - ARC]} strokeDashoffset={-ARC * i} />
      ))}
    </Svg>
  );
}
