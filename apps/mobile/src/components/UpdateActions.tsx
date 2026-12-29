import { StyleSheet, Text, View } from "react-native";
import { useUpdateStore } from "../update/updateStore";
import { colors, fonts } from "../theme/tokens";
import { Button } from "./Button";

// apart from the sheet so download progress doesn't rerender the notes
export function UpdateActions() {
  const progress = useUpdateStore((s) => s.progress);
  const downloaded = useUpdateStore((s) => s.downloaded);
  const error = useUpdateStore((s) => s.error);
  const update = useUpdateStore((s) => s.update);
  const dismiss = useUpdateStore((s) => s.dismiss);
  const label = progress !== null ? `Downloading… ${Math.round(progress * 100)}%` : downloaded ? "Install update" : "Download update";
  return (
    <View style={styles.root}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button label={label} disabled={progress !== null} onPress={() => void update()} />
      <Button label="Maybe later" variant="ghost" onPress={dismiss} />
      <Text style={styles.fine}>Android will ask you to confirm the install.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8 },
  error: { fontFamily: fonts.medium, fontSize: 12.5, color: colors.errorText, textAlign: "center" },
  fine: { fontFamily: fonts.medium, fontSize: 11, color: colors.dim, textAlign: "center" },
});
