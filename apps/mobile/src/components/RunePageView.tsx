import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { pickPerk, pickShard, setPrimary, setSub, treeById, type RuneDraft, type RuneTree } from "../runes/runes";
import { colors, fonts } from "../theme/tokens";
import { AppText } from "./AppText";
import { RuneTreeSection } from "./RuneTreeSection";

type Props = {
  draft: RuneDraft;
  trees: readonly RuneTree[];
  canSave: boolean;
  dirty: boolean;
  saving: boolean;
  error: string | null;
  onChange: (update: (d: RuneDraft) => RuneDraft) => void;
  onReset: () => void;
  onSave: () => void;
};

// The selected rune page, editable in place: both trees, the perks and the shards. Reset undoes the edits; Save is only for the
// player's own pages, a recommended page has none.
export function RunePageView({ draft, trees, canSave, dirty, saving, error, onChange, onReset, onSave }: Props) {
  const primary = treeById(trees, draft.primaryStyleId);
  const sub = treeById(trees, draft.subStyleId);
  if (!primary || !sub) return null;

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <RuneTreeSection role="primary" tree={primary} trees={trees} draft={draft} onTree={(id) => onChange((d) => setPrimary(d, trees, id))} onPerk={(id) => onChange((d) => pickPerk(d, trees, id))} onShard={(row, id) => onChange((d) => pickShard(d, row, id))} />
      <RuneTreeSection role="sub" tree={sub} trees={trees} draft={draft} onTree={(id) => onChange((d) => setSub(d, trees, id))} onPerk={(id) => onChange((d) => pickPerk(d, trees, id))} onShard={(row, id) => onChange((d) => pickShard(d, row, id))} />
      {error ? <AppText variant="mono" style={styles.error}>{error}</AppText> : null}
      <View style={styles.actions}>
        <Pressable onPress={onReset} disabled={!dirty} accessibilityRole="button" style={[styles.button, !dirty && styles.off]}>
          <AppText variant="body" style={styles.buttonText}>Reset</AppText>
        </Pressable>
        {canSave ? (
          <Pressable onPress={onSave} disabled={!dirty || saving} accessibilityRole="button" style={[styles.button, styles.save, (!dirty || saving) && styles.off]}>
            <AppText variant="body" style={[styles.buttonText, styles.saveText]}>{saving ? "Saving…" : "Save page"}</AppText>
          </Pressable>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14, paddingTop: 6, paddingBottom: 10 },
  error: { color: colors.errorText, textAlign: "center" },
  actions: { flexDirection: "row", gap: 8 },
  button: { flex: 1, height: 38, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  save: { backgroundColor: colors.accent },
  off: { opacity: 0.35 },
  buttonText: { fontFamily: fonts.bold, fontSize: 12, color: colors.dim },
  saveText: { color: colors.accentText },
});
