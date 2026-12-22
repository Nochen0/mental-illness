import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { pickRole, ROLES, SECONDARY_ROLES } from "../champSelect/derive";
import { useSetPositions } from "../hooks/useSetPositions";
import { colors } from "../theme/tokens";
import { AppText } from "./AppText";
import { RoleMenu } from "./RoleMenu";
import { RoleSlotButton } from "./RoleSlotButton";
import type { Anchor } from "./SpellMenu";

type Props = { positions: readonly [string | null, string | null] };

const LABELS = ["Primary", "Secondary"] as const;

// My two lane preferences. Tapping a slot opens a menu above it with every role.
export function RoleSlots({ positions }: Props) {
  const { set, error } = useSetPositions();
  const [open, setOpen] = useState<{ slot: 0 | 1; anchor: Anchor } | null>(null);
  return (
    <View style={styles.root}>
      <View style={styles.row}>
        {([0, 1] as const).map((slot) => (
          <RoleSlotButton key={slot} label={LABELS[slot]} role={positions[slot]} open={open?.slot === slot} disabled={slot === 1 && positions[0] === "fill"} onPress={(anchor) => setOpen({ slot, anchor })} />
        ))}
      </View>
      {error ? <AppText variant="dim" style={styles.error}>{error}</AppText> : null}
      {open ? (
        <RoleMenu
          anchor={open.anchor}
          title={`${LABELS[open.slot]} role`}
          roles={open.slot === 0 ? ROLES : SECONDARY_ROLES}
          current={positions[open.slot]}
          other={positions[open.slot === 0 ? 1 : 0]}
          onChoose={(role) => {
            void set(...pickRole(positions, open.slot, role));
            setOpen(null);
          }}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: "center", gap: 8, marginTop: 12 },
  row: { flexDirection: "row", gap: 24 },
  error: { color: colors.errorText, fontSize: 13 },
});
