import { useCameraPermissions } from "expo-camera";
import { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { session } from "../app/services";
import { AppText } from "../components/AppText";
import { Button } from "../components/Button";
import { CancelAdding } from "../components/CancelAdding";
import { DisclaimerButton } from "../components/DisclaimerButton";
import { PasteCodeModal } from "../components/PasteCodeModal";
import { ScanFrame } from "../components/ScanFrame";
import { parsePairingInput } from "../connection/pairing";
import { colors } from "../theme/tokens";

export function PairScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [pasteOpen, setPasteOpen] = useState(false);
  const [notCode, setNotCode] = useState(false);
  const busy = useRef(false);

  const onScanned = (data: string) => {
    if (busy.current) return;
    const payload = parsePairingInput(data);
    if (!payload) {
      setNotCode(true);
      return;
    }
    busy.current = true;
    void session.pairWith(payload.url, payload.secret).finally(() => {
      busy.current = false;
    });
  };

  return (
    <View style={styles.root}>
      <DisclaimerButton style={styles.info} />
      <AppText variant="title">
        Pair with your <AppText variant="title">PC</AppText>
      </AppText>
      <AppText variant="dim" style={styles.sub}>
        Run <AppText variant="mono" style={styles.code}>pair</AppText> in the agent and scan the QR code.
      </AppText>

      {permission?.granted ? (
        <ScanFrame onScanned={onScanned} />
      ) : (
        <View style={styles.noCamera}>
          <AppText variant="dim" style={styles.noCameraText}>
            {permission && !permission.canAskAgain ? "Camera access is off. Enable it in the app settings, or paste the code." : "The camera is only used to scan the pairing QR code."}
          </AppText>
          {permission?.canAskAgain !== false ? <Button label="Allow camera" onPress={() => void requestPermission()} variant="ghost" /> : null}
        </View>
      )}

      {notCode ? <AppText variant="dim" style={styles.warn}>That QR code isn't a pairing code.</AppText> : null}
      <Button label="Paste pairing code" variant="ghost" onPress={() => setPasteOpen(true)} />
      <CancelAdding />
      <PasteCodeModal visible={pasteOpen} onClose={() => setPasteOpen(false)} onSubmit={(url, secret) => void session.pairWith(url, secret)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", padding: 26, gap: 14 },
  info: { position: "absolute", top: 8, right: 14 },
  sub: { textAlign: "center", maxWidth: 290 },
  code: { color: colors.text, backgroundColor: colors.panel2 },
  noCamera: { width: 236, minHeight: 236, borderRadius: 8, borderWidth: 1, borderColor: colors.lineHi, backgroundColor: colors.panel, alignItems: "center", justifyContent: "center", padding: 18, gap: 12 },
  noCameraText: { textAlign: "center", fontSize: 13 },
  warn: { color: colors.warn, fontSize: 13 },
});
