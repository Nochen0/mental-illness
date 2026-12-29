import { useEffect, type ComponentRef, type Ref } from "react";
import { BackHandler, Keyboard, StyleSheet, TextInput } from "react-native";
import { colors, fonts } from "../theme/tokens";

export type SearchInputRef = ComponentRef<typeof TextInput>;
type Props = { ref: Ref<SearchInputRef>; open: boolean; value: string; onChangeText: (text: string) => void; onOpen: () => void; onClose: () => void };

export function SearchInput({ ref, open, value, onChangeText, onOpen, onClose }: Props) {
  useEffect(() => {
    if (!open) return;
    // Android's back button hides the keyboard but leaves the input focused
    const hidden = Keyboard.addListener("keyboardDidHide", () => Keyboard.dismiss());
    // only reached when no on-screen keyboard is up, e.g. with a hardware keyboard
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      Keyboard.dismiss();
      return true;
    });
    return () => {
      hidden.remove();
      back.remove();
    };
  }, [open]);
  return (
    <TextInput
      ref={ref}
      value={value}
      onChangeText={onChangeText}
      onFocus={onOpen}
      onBlur={onClose}
      submitBehavior="submit"
      returnKeyType="search"
      placeholder="Search champions"
      placeholderTextColor={colors.dim}
      autoCapitalize="none"
      autoCorrect={false}
      importantForAccessibility={open ? "auto" : "no-hide-descendants"}
      style={[styles.input, !open && styles.closed]}
    />
  );
}

const styles = StyleSheet.create({
  // Android refuses or drops focus on a zero-width view, which this would be while the field is still narrow
  input: { flex: 1, minWidth: 40, height: "100%", paddingVertical: 0, paddingHorizontal: 0, color: colors.text, fontFamily: fonts.medium, fontSize: 14 },
  closed: { opacity: 0 },
});
