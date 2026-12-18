import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import type { RunePageEntry } from "../runes/entries";
import type { RunePerk, RuneTree } from "../runes/runes";
import { colors } from "../theme/tokens";
import { AppText } from "./AppText";
import { RunePageSummary } from "./RunePageSummary";

type Props = {
  entries: readonly RunePageEntry[];
  selectedKey: string;
  edited: boolean;
  perks: ReadonlyMap<number, RunePerk>;
  trees: readonly RuneTree[];
  onSelect: (key: string) => void;
  children: ReactNode;
};

const BUTTON_HEIGHT = 52;
const GROUPS = [
  { kind: "recommended", title: "RECOMMENDED" },
  { kind: "mine", title: "MY PAGES" },
] as const;

// The collapsed page select with the selected page under it. The list opens over the page, so the page keeps its place; it is
// passed as children so opening and closing the list does not rerender it.
export function RunePageSelect({ entries, selectedKey, edited, perks, trees, onSelect, children }: Props) {
  const [open, setOpen] = useState(false);
  const selected = entries.find((e) => e.key === selectedKey);

  return (
    <View style={styles.root}>
      {selected ? (
        <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button" accessibilityLabel="Rune page" accessibilityState={{ expanded: open }} style={[styles.button, open && styles.buttonOpen]}>
          <RunePageSummary entry={selected} edited={edited} perks={perks} trees={trees} />
          <AppText variant="mono" style={styles.chevron}>{open ? "▲" : "▼"}</AppText>
        </Pressable>
      ) : null}
      <View style={styles.page}>{children}</View>
      {open ? (
        <ScrollView style={styles.list} nestedScrollEnabled>
          {GROUPS.map(({ kind, title }) => {
            const group = entries.filter((e) => e.kind === kind);
            if (group.length === 0) return null;
            return (
              <View key={kind}>
                <AppText variant="mono" style={styles.group}>{title}</AppText>
                {group.map((entry) => (
                  <Pressable
                    key={entry.key}
                    onPress={() => {
                      setOpen(false);
                      onSelect(entry.key);
                    }}
                    accessibilityRole="button"
                    style={[styles.option, entry.key === selectedKey && styles.optionOn]}
                  >
                    <RunePageSummary entry={entry} edited={false} perks={perks} trees={trees} />
                  </Pressable>
                ))}
              </View>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, minHeight: 0 },
  button: { height: BUTTON_HEIGHT, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.lineHi, borderRadius: 8 },
  buttonOpen: { borderColor: colors.text, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  chevron: { fontSize: 11 },
  page: { flex: 1, minHeight: 0, marginTop: 8 },
  list: { position: "absolute", left: 0, right: 0, top: BUTTON_HEIGHT, maxHeight: 330, zIndex: 5, elevation: 5, backgroundColor: colors.panel, borderWidth: 1, borderTopWidth: 0, borderColor: colors.text, borderBottomLeftRadius: 8, borderBottomRightRadius: 8 },
  group: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 4, fontSize: 10, letterSpacing: 1.2 },
  option: { paddingHorizontal: 12, paddingVertical: 7, borderLeftWidth: 3, borderLeftColor: "transparent" },
  optionOn: { borderLeftColor: colors.accent, backgroundColor: colors.panel2 },
});
