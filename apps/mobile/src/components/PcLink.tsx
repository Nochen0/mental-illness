import { useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { colors, fonts } from "../theme/tokens";
import { PcSheet } from "./PcSheet";

// The small footer link that opens the PC list.
export function PcLink() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable onPress={() => setOpen(true)} hitSlop={10}>
        <Text style={styles.link}>Switch or remove PC</Text>
      </Pressable>
      <PcSheet visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  link: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.dim, textDecorationLine: "underline" },
});
