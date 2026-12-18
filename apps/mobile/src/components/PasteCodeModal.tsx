import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, TextInput, View } from "react-native";
import { parsePairingInput } from "../connection/pairing";
import { colors, fonts, radius } from "../theme/tokens";
import { AppText } from "./AppText";
import { Button } from "./Button";

type Props = { visible: boolean; onClose: () => void; onSubmit: (url: string, secret: string) => void };

export function PasteCodeModal({ visible, onClose, onSubmit }: Props) {
  const [text, setText] = useState("");
  const [invalid, setInvalid] = useState(false);

  const submit = () => {
    const payload = parsePairingInput(text);
    if (!payload) return setInvalid(true);
    setInvalid(false);
    setText("");
    onClose();
    onSubmit(payload.url, payload.secret);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.backdrop}>
        <Pressable style={styles.dismiss} onPress={onClose} />
        <View style={styles.sheet}>
          <AppText variant="heading">Paste the pairing code</AppText>
          <AppText variant="dim" style={styles.hint}>
            Copy the code the agent prints under the QR code and paste it here.
          </AppText>
          <TextInput
            value={text}
            onChangeText={(t) => {
              setText(t);
              setInvalid(false);
            }}
            multiline
            autoCapitalize="none"
            autoCorrect={false}
            placeholder='{"v":1,"url":"ws://…","secret":"…"}'
            placeholderTextColor={colors.dim}
            style={styles.input}
          />
          {invalid ? <AppText variant="dim" style={styles.error}>That isn't a pairing code.</AppText> : null}
          <Button label="Pair" onPress={submit} disabled={text.trim().length === 0} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.6)" },
  dismiss: { flex: 1 },
  sheet: { backgroundColor: colors.panel, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 18, paddingBottom: 26, gap: 10, borderWidth: 1, borderColor: colors.line },
  hint: { fontSize: 13 },
  input: { minHeight: 90, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.line, borderRadius: radius.rs, padding: 12, color: colors.text, fontFamily: fonts.mono, fontSize: 12, textAlignVertical: "top" },
  error: { color: colors.errorText, fontSize: 13 },
});
