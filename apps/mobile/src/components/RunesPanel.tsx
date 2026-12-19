import { StyleSheet, View } from "react-native";
import { useRunePages } from "../hooks/useRunePages";
import { useRuneTrees } from "../hooks/useRuneTrees";
import { colors } from "../theme/tokens";
import { AppText } from "./AppText";
import { RunePageSelect } from "./RunePageSelect";
import { RunePageView } from "./RunePageView";

// My runes: one select holding the recommended pages and my own, and the selected page under it.
export function RunesPanel() {
  const { trees, perks } = useRuneTrees();
  const pages = useRunePages();
  const { selected, draft } = pages;

  if (!trees || !perks || pages.loading) return <View style={styles.note}><AppText variant="mono">Loading runes…</AppText></View>;
  if (!selected || !draft) return <View style={styles.note}><AppText variant="mono">No rune pages</AppText></View>;

  return (
    <RunePageSelect entries={pages.entries} selectedKey={selected.key} edited={pages.dirty} perks={perks} trees={trees} onSelect={pages.select}>
      <RunePageView draft={draft} trees={trees} canSave={selected.kind === "mine"} dirty={pages.dirty} saving={pages.saving} error={pages.error} onChange={pages.change} onReset={pages.reset} onSave={pages.save} />
    </RunePageSelect>
  );
}

const styles = StyleSheet.create({
  note: { height: 120, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.line, borderRadius: 8, backgroundColor: colors.panel },
});
