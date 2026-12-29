import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { colors, fonts, radius } from "../theme/tokens";
import { AppText } from "./AppText";
import { FriendSheet } from "./FriendSheet";
import { PlusIcon } from "./PlusIcon";

export function InviteFriendsButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Invite friends" onPress={() => setOpen(true)} style={({ pressed }) => [styles.root, pressed && styles.pressed]}>
        <View style={styles.box}>
          <PlusIcon color={colors.dim} />
        </View>
        <AppText variant="dim" style={styles.label}>Invite</AppText>
      </Pressable>
      {open ? <FriendSheet onClose={() => setOpen(false)} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  root: { width: 68, alignItems: "center", gap: 6 },
  pressed: { opacity: 0.6 },
  box: { width: 52, height: 52, borderRadius: radius.r, borderWidth: 1, borderColor: colors.lineHi, backgroundColor: colors.panel, alignItems: "center", justifyContent: "center" },
  label: { fontFamily: fonts.semibold, fontSize: 11.5 },
});
