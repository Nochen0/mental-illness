import Svg, { Path } from "react-native-svg";

const PATHS = { left: "M15 6l-6 6 6 6", right: "M9 6l6 6-6 6", up: "M6 15l6-6 6 6", down: "M6 9l6 6 6-6" } as const;

export function ChevronIcon({ size = 16, color, direction }: { size?: number; color: string; direction: keyof typeof PATHS }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={PATHS[direction]} fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
