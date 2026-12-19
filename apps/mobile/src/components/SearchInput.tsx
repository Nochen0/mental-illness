import { StyleSheet, TextInput } from "react-native";
import { colors, fonts, radius } from "../theme/tokens";
import { usePalette } from "../theme/mode";

type Props = { value: string; onChangeText: (text: string) => void };

export function SearchInput({ value, onChangeText }: Props) {
  const palette = usePalette();
  return (
    <TextInput value={value} onChangeText={onChangeText} placeholder="Search champions" placeholderTextColor={colors.dim} autoCapitalize="none" autoCorrect={false} style={[styles.input, { backgroundColor: palette.panel, borderColor: palette.line }]} />
  );
}

const styles = StyleSheet.create({
  input: { height: 44, paddingLeft: 38, paddingRight: 12, borderWidth: 1, borderRadius: radius.rs, color: colors.text, fontFamily: fonts.medium, fontSize: 14 },
});
