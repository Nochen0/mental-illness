import { StyleSheet, Text, View } from "react-native";
import { useUpdateStore } from "../update/updateStore";
import { useUpdateHeld } from "../update/useUpdateHeld";
import { colors, fonts } from "../theme/tokens";
import { AppText } from "./AppText";
import { Sheet } from "./Sheet";
import { UpdateActions } from "./UpdateActions";
import { UpdateNotes } from "./UpdateNotes";

export function UpdateSheet() {
  const release = useUpdateStore((s) => s.release);
  const dismissed = useUpdateStore((s) => s.dismissed);
  const dismiss = useUpdateStore((s) => s.dismiss);
  const held = useUpdateHeld();
  if (!release) return null;
  return (
    <Sheet visible={!dismissed && !held} onClose={dismiss} style={styles.sheet}>
      <View style={styles.grab} />
      <AppText variant="heading" style={styles.title}>A new version is ready</AppText>
      <AppText variant="mono">{`${release.version}  ·  about ${Math.round(release.size / 1e6)} MB`}</AppText>
      <UpdateNotes notes={release.notes} />
      <Text style={styles.kept}>Your pairing and settings stay on this phone.</Text>
      <UpdateActions />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  sheet: { maxHeight: "88%" },
  grab: { width: 38, height: 4, borderRadius: 4, backgroundColor: colors.lineHi, alignSelf: "center", marginBottom: 6 },
  title: { fontFamily: fonts.black, fontSize: 21 },
  kept: { fontFamily: fonts.medium, fontSize: 11, color: colors.dim },
});
