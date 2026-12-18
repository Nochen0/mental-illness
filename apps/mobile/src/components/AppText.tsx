import type { ReactNode } from "react";
import { StyleSheet, Text, type StyleProp, type TextStyle } from "react-native";
import { colors, fonts } from "../theme/tokens";

export type TextVariant = "title" | "heading" | "body" | "dim" | "label" | "mono";

type Props = { variant?: TextVariant; style?: StyleProp<TextStyle>; numberOfLines?: number; children: ReactNode };

export function AppText({ variant = "body", style, numberOfLines, children }: Props) {
  return (
    <Text style={[styles[variant], style]} numberOfLines={numberOfLines}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.bold, fontSize: 24, color: colors.text, letterSpacing: -0.3 },
  heading: { fontFamily: fonts.bold, fontSize: 18, color: colors.text, letterSpacing: -0.2 },
  body: { fontFamily: fonts.medium, fontSize: 14, color: colors.text },
  dim: { fontFamily: fonts.medium, fontSize: 14, color: colors.dim },
  label: { fontFamily: fonts.monoBold, fontSize: 10.5, color: colors.accent, letterSpacing: 1.5, textTransform: "uppercase" },
  mono: { fontFamily: fonts.mono, fontSize: 12, color: colors.dim },
});
