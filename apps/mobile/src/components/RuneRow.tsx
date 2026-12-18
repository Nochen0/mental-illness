import { Children, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";

type Props = { color: string; lit: boolean; columns: number; height: number; divider: boolean; children: ReactNode };

export const RUNE_COLUMN = 56;
const CELL = 68;

// A row of runes beside a node on the tree's vertical line, with a thin diamond-ended divider above it. Runes sit in fixed-width
// cells centred in the row, so rows of three line up under rows of four.
export function RuneRow({ color, lit, columns, height, divider, children }: Props) {
  return (
    <View>
      {divider ? (
        <View style={styles.divider}>
          <View style={[styles.diamond, { borderColor: color }]} />
          <View style={[styles.line, { backgroundColor: color }]} />
          <View style={[styles.diamond, { borderColor: color }]} />
        </View>
      ) : null}
      <View style={[styles.row, { minHeight: height }]}>
        <View style={styles.nodeColumn}>
          <View style={[styles.node, lit && { backgroundColor: "#e6e6e6", borderColor: color }]} />
        </View>
        <View style={styles.perks}>
          <View style={[styles.cells, { width: columns * CELL }]}>
            {Children.map(children, (child) => (
              <View style={styles.cell}>{child}</View>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  nodeColumn: { width: RUNE_COLUMN, alignItems: "center" },
  node: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: "#55555c", backgroundColor: "#333" },
  perks: { flex: 1, alignItems: "center" },
  cells: { flexDirection: "row", maxWidth: "100%" },
  cell: { flex: 1, alignItems: "center" },
  divider: { marginLeft: RUNE_COLUMN, height: 9, flexDirection: "row", alignItems: "center", opacity: 0.5 },
  line: { flex: 1, height: 1 },
  diamond: { width: 5, height: 5, borderWidth: 1, transform: [{ rotate: "45deg" }] },
});
