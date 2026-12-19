import { AppText } from "./AppText";
import { RoleIcon } from "./RoleIcon";

type Props = { role: string | null; size: number; color: string };

// A role's icon; an empty slot shows a dash.
export function RoleGlyph({ role, size, color }: Props) {
  return role ? <RoleIcon position={role} size={size} color={color} /> : <AppText variant="mono">–</AppText>;
}
