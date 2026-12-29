import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { session } from "../app/services";
import { AppText } from "../components/AppText";
import { Button } from "../components/Button";
import { CancelAdding } from "../components/CancelAdding";
import { PasteCodeModal } from "../components/PasteCodeModal";
import { colors, fonts } from "../theme/tokens";

const REASONS = {
  rejected: [
    ["Expired.", "Codes last 5 minutes."],
    ["Already used.", "Each code works once."],
    ["Another PC.", "The code belongs to a different PC."],
  ],
  unreachable: [
    ["Can't reach your PC.", "Make sure the Desktop App is running."],
    ["Different network.", "The phone must be on the same network, or on a VPN to it."],
    ["Firewall.", "Allow Mental Illness (agent.exe) through Windows Firewall."],
  ],
} as const;

export function PairErrorScreen({ kind }: { kind: "rejected" | "unreachable" }) {
  const [pasteOpen, setPasteOpen] = useState(false);
  return (
    <View style={styles.root}>
      <View style={styles.middle}>
        <View style={styles.icon}>
          <AppText variant="title" style={styles.x}>×</AppText>
        </View>
        <AppText variant="title">{kind === "rejected" ? "That code didn't work" : "Couldn't reach your PC"}</AppText>
        <View style={styles.reasons}>
          {REASONS[kind].map(([lead, rest]) => (
            <View key={lead} style={styles.reason}>
              <AppText variant="dim" style={styles.reasonText}>
                <AppText variant="body" style={styles.lead}>{lead} </AppText>
                {rest}
              </AppText>
            </View>
          ))}
        </View>
      </View>
      <View style={styles.actions}>
        <Button label="Scan again" onPress={() => session.clearPairError()} />
        <Button label="Paste code" variant="ghost" onPress={() => setPasteOpen(true)} />
        <CancelAdding />
      </View>
      <PasteCodeModal visible={pasteOpen} onClose={() => setPasteOpen(false)} onSubmit={(url, secret) => void session.pairWith(url, secret)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 18, paddingBottom: 22 },
  middle: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14 },
  icon: { width: 64, height: 64, borderRadius: 16, backgroundColor: colors.errorBg, borderWidth: 1, borderColor: colors.errorLine, alignItems: "center", justifyContent: "center" },
  x: { color: "#ff7a7e", fontSize: 32, lineHeight: 36 },
  reasons: { alignSelf: "stretch", gap: 8, marginTop: 4 },
  reason: { backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line, borderRadius: 6, paddingVertical: 10, paddingHorizontal: 12 },
  reasonText: { fontSize: 13 },
  lead: { fontFamily: fonts.bold, fontSize: 13 },
  actions: { gap: 8 },
});
